import * as T from "three";
import { tachaduraTuning as tuning } from "./character-config";
import { clamp } from "./config";
import { cutProgress, type Tachadura } from "./player-abilities";
import { SpecialAtlas, type SpecialGesture } from "./special-atlas";
import { tachaduraPose } from "./special-animation";
import { UltimateSplash } from "./ultimate-art";

const strokeBounds = [
  [0.09, 0.51], [0.08, 0.91], [0.08, 0.91],
  [0.08, 0.92], [0.08, 0.92], [0.07, 0.92],
];

export class TachaduraView {
  private readonly castArt = new SpecialAtlas("tachadura_cast");
  private readonly trails = tuning.angles.map(() => ({
    atlas: new SpecialAtlas("tachadura_fx"),
    mesh: new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({
      transparent: true, alphaTest: .02, depthWrite: false, fog: false, toneMapped: false,
    })),
  }));
  private readonly splash: UltimateSplash;

  constructor(scene: T.Scene) {
    this.splash = new UltimateSplash(scene);
    for (const { mesh } of this.trails) {
      mesh.rotation.order = "YXZ";
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = -1;
      mesh.visible = false;
      scene.add(mesh);
    }
  }

  async prepare() {
    await Promise.all([this.castArt.prepare(), ...this.trails.map(({ atlas }) => atlas.prepare())]);
  }

  draw(cast: Tachadura | undefined, time: number, reduced: boolean): SpecialGesture | undefined {
    this.splash.clear();
    for (const { mesh } of this.trails) mesh.visible = false;
    if (!cast) return undefined;
    const age = time - cast.started;
    const sample = tachaduraPose(age, reduced);
    const charging = age < tuning.prepare;
    const last = cast.segments.at(-1)!;
    const charge = clamp(age / tuning.prepare, 0, 1);
    if (charging) {
      const { x, z } = cast.segments[0].origin;
      this.splash.anticipation(x, z, charge);
    } else if (sample.burst >= 0 && sample.fade > 0 && cast.segments.some((segment) => segment.distance > 0)) {
      const turn = cast.segments[1].end;
      this.splash.impact(turn.x, turn.z, sample.burst, cast.width * 5.3, reduced, cast.segments);
      if (!reduced) {
        for (const [index, segment] of cast.segments.entries()) {
          if (segment.distance > .03)
            this.splash.trail(segment.origin.x, segment.origin.z, Math.atan2(segment.direction.z, segment.direction.x),
              segment.distance * sample.fade, time, index);
        }
      }
    }
    for (const [index, segment] of cast.segments.entries()) {
      const { atlas, mesh } = this.trails[index];
      const progress = charging ? 1 : cutProgress(age, index);
      const distance = segment.distance * progress;
      if (distance < .025 || sample.fade <= 0) continue;
      const frame = charging ? 2 : progress < .37 ? 0 : progress < .92 ? 1 :
        sample.burst < 0 ? 2 : sample.burst < .20 || reduced ? 3 : sample.burst < .4 ? 4 : 5;
      const drawn = atlas.frame(frame);
      if (!drawn) continue;
      const [left, right] = strokeBounds[frame];
      const length = distance / (right - left);
      const width = charging ? .75 : cast.width * (frame === 3 ? 5.2 : 4.2 - 1.95 * sample.tension);
      const forwards = (0.5 - left) * length;
      const across = (0.5 - drawn.anchor.y) * width;
      const { x, z } = segment.direction;
      const angle = Math.atan2(z, x);
      mesh.visible = true;
      if (mesh.material.map !== drawn.texture) {
        mesh.material.map = drawn.texture;
        mesh.material.needsUpdate = true;
      }
      mesh.position.set(segment.origin.x + x * forwards - z * across, .048 + index * .002,
        segment.origin.z + z * forwards + x * across);
      mesh.rotation.y = -angle;
      mesh.scale.set(length, width, 1);
      mesh.material.opacity = charging ? charge * .36 : sample.fade * (.89 + .11 * Math.cos(age * 22));
      if (!charging && !reduced && sample.burst < 0)
        this.splash.trail(segment.origin.x, segment.origin.z, angle, distance, time, index);
    }
    this.splash.commit();
    if (sample.body < 0) return undefined;
    const segment = cast.segments[sample.leg] ?? (charging ? cast.segments[0] : last);
    return {
      atlas: this.castArt,
      frame: sample.smear && segment.distance <= .025 ? 1 : sample.body,
      opacity: sample.bodyAlpha,
      direction: segment.direction,
      smear: sample.smear && segment.distance > .025,
      compression: charging ? charge : 0,
    };
  }

  dispose() {
    for (const { atlas, mesh } of this.trails) {
      mesh.geometry.dispose();
      mesh.material.dispose();
      atlas.dispose();
    }
    this.castArt.dispose();
    this.splash.dispose();
  }
}
