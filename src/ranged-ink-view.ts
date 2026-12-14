import * as T from "three";
import { archiveCanvas, archiveTexture } from "./archive-paper";
import { routeTuning } from "./character-config";
import type { Game } from "./model";
import { rangedArt } from "./ranged-ink-art";
import { bowOrigin } from "./ranged-ink";
import { bowChargePose, bowFormation, formationTile } from "./bow-formation";
import { rangedInkWeapons as weapons } from "./ranged-ink-config";
import type { RenderMotion } from "./render-motion";
import { heldWeaponOrder } from "./weapon-art";
import { pistolCompanionSlots } from "./pistol-pose";

const bowHeight = 1.38;
const formationSize = 1.38;
const bowRoll = -Math.PI * 0.82;
const stringDraw = 0.33;
const [formationWidth, formationHeight] = bowFormation.frameSize;
const [tailX, tailY] = bowFormation.tailAnchor;
const [tipX, tipY] = bowFormation.tipAnchor;
const tipFromTail = ((tipX - tailX) / formationWidth) * formationSize;
const tipLift = ((tipY - tailY) / formationHeight) * formationSize;

function compassRose() {
  const ctx = archiveCanvas(256, 256);
  ctx.translate(128, 128);
  for (let i = 0; i < 48; i++) {
    ctx.rotate(Math.PI / 24);
    ctx.strokeStyle = "#681720";
    ctx.lineWidth = i % 6 ? 3 : 6;
    ctx.beginPath();
    ctx.moveTo(0, 96);
    ctx.lineTo(0, i % 6 ? 101 : 114);
    ctx.stroke();
  }
  for (const radius of [88, 94]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  for (let i = 0; i < 8; i++) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(17 * side, -22);
      ctx.lineTo(0, i % 2 ? -78 : -124);
      ctx.closePath();
      ctx.fillStyle = side < 0 ? "#a32c20" : "#ffe4ae";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.rotate(Math.PI / 4);
  }
  return archiveTexture(ctx);
}

function inkStroke(red = false) {
  const canvas = document.createElement("canvas");
  canvas.width = 192;
  canvas.height = 48;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = red ? "#981f20" : "#342636";
  ctx.beginPath();
  ctx.moveTo(0, 27);
  for (let x = 8; x <= 184; x += 8) {
    const taper = Math.sin((x / 192) * Math.PI) ** 0.42;
    ctx.lineTo(x, 24 - taper * (13 + 4 * Math.sin(x * 0.66)));
  }
  ctx.lineTo(192, 22);
  for (let x = 184; x >= 8; x -= 8) {
    const taper = Math.sin((x / 192) * Math.PI) ** 0.55;
    ctx.lineTo(x, 25 + taper * (11 + 4 * Math.cos(x * 0.73)));
  }
  ctx.fill();
  ctx.strokeStyle = "#f0dcc5";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, 27);
  ctx.quadraticCurveTo(92, 12, 177, 22);
  ctx.stroke();
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

type Picture = { url: string; aspect: number };
type Quad = T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
type Point = { x: number; z: number };

export class RangedInkView {
  private readonly root = new T.Group();
  private readonly plane = new T.PlaneGeometry(1, 1);
  private readonly textureLoader = new T.TextureLoader();
  private readonly textures = new Map<string, T.Texture>();
  private readonly compass = compassRose();
  private readonly thread = inkStroke(true);
  private readonly strokeMap = inkStroke();
  private readonly quads: Quad[] = [];
  private readonly inverse = new T.Quaternion();
  private readonly spin = new T.Quaternion();
  private readonly normal = new T.Vector3(0, 0, 1);
  private readonly direction = new T.Vector3();
  private used = 0;

  constructor(scene: T.Scene) {
    scene.add(this.root);
  }

  private texture(url: string) {
    const cached = this.textures.get(url);
    if (cached) return cached;
    const texture = this.textureLoader.load(url);
    texture.colorSpace = T.SRGBColorSpace;
    this.textures.set(url, texture);
    return texture;
  }

  private quad(map: T.Texture, opacity = 1) {
    const index = this.used++;
    let quad = this.quads[index];
    if (!quad) {
      quad = new T.Mesh(
        this.plane,
        new T.MeshBasicMaterial({
          transparent: true,
          alphaTest: 0.035,
          depthWrite: false,
          toneMapped: false,
          fog: false,
        }),
      );
      this.root.add(quad);
      this.quads.push(quad);
    }
    if (!quad.material.map) quad.material.needsUpdate = true;
    quad.material.map = map;
    quad.material.opacity = opacity;
    quad.renderOrder = 0;
    quad.visible = true;
    return quad;
  }

  private picture(art: Picture) {
    return this.quad(this.texture(art.url));
  }

  private face(quad: Quad, camera: T.Camera, angle: number, offset = 0) {
    this.direction
      .set(Math.cos(angle), 0, Math.sin(angle))
      .applyQuaternion(this.inverse);
    quad.quaternion
      .copy(camera.quaternion)
      .multiply(
        this.spin.setFromAxisAngle(
          this.normal,
          Math.atan2(this.direction.y, this.direction.x) + offset,
        ),
      );
  }

  private drawFormation(
    camera: T.Camera,
    start: Point,
    angle: number,
    charge: ReturnType<typeof bowChargePose>,
  ) {
    const map = this.texture(rangedArt.formation);
    const tile = formationTile(charge.frame);
    // Only one bow can be equipped and one arrow can form at a time.
    map.offset.set(tile.u, tile.v);
    map.repeat.set(tile.width, tile.height);
    const mesh = this.quad(map);
    mesh.renderOrder = heldWeaponOrder;
    mesh.position.set(start.x, bowHeight + 0.07, start.z);
    this.face(mesh, camera, angle);
    const tail = -tipFromTail + stringDraw * (1 - charge.progress);
    mesh.translateX(tail + (0.5 - tailX / formationWidth) * formationSize);
    mesh.translateY(tipLift + (tailY / formationHeight - 0.5) * formationSize);
    mesh.translateZ(0.035);
    mesh.scale.setScalar(formationSize);
  }

  private stroke(
    from: Point,
    to: Point,
    y: number,
    width: number,
    opacity: number,
    red = false,
  ) {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const length = Math.hypot(dx, dz);
    if (length < 0.04) return;
    const quad = this.quad(red ? this.thread : this.strokeMap, opacity);
    quad.position.set((from.x + to.x) / 2, y, (from.z + to.z) / 2);
    quad.rotation.set(-Math.PI / 2, 0, -Math.atan2(dz, dx));
    quad.scale.set(length, width, 1);
  }

  private drawRoute(g: Game, camera: T.Camera, time: number, blend: number, low: boolean) {
    const { cast, marks } = g.route;
    const fade = cast ? T.MathUtils.clamp((cast.ends - time) / routeTuning.fade, 0, 1) : 1;
    const age = cast ? Math.max(0, time - cast.start) : 0;
    const count = cast ? cast.flights.length : marks.length;
    let last: Point | undefined;
    for (let i = 0; i < count; i++) {
      const flight = cast?.flights[i];
      const mark = flight?.from ?? marks[i];
      const alpha = cast ? fade : .55 * Math.min(1, Math.max(0, routeTuning.memory - (time - mark.at)));
      if (last && (cast || !low)) this.stroke(last, mark, .07, cast ? .22 : .085, alpha, true);
      last = mark;
      const pin = this.quad(this.compass, alpha);
      pin.position.set(mark.x, .08, mark.z);
      pin.rotation.set(-Math.PI / 2, 0, low || !cast ? 0 : -age * 2);
      pin.scale.setScalar(cast ? .86 : .44);
      if (!flight || !cast || time < flight.launch) continue;
      const x = T.MathUtils.lerp(flight.previous.x, flight.x, blend);
      const z = T.MathUtils.lerp(flight.previous.z, flight.z, blend);
      const angle = Math.atan2(z - mark.z, x - mark.x);
      const tail = Math.max(0, 1 - (time - flight.launch - routeTuning.flight) / .3);
      if (!low && tail > 0) this.stroke(mark, { x, z }, .78, .46, .83 * tail);
      if (flight.landed) continue;
      const arrow = this.picture(rangedArt.arrow);
      arrow.position.set(x, .81, z);
      this.face(arrow, camera, angle);
      arrow.translateX((.5 - rangedArt.arrow.tip[0]) * 2.45);
      arrow.scale.set(2.45, 2.45 / rangedArt.arrow.aspect, 1);
    }
    if (!cast) return;
    const rose = this.quad(this.compass, fade);
    rose.position.set(cast.aim.x, .09, cast.aim.z);
    rose.rotation.set(-Math.PI / 2, 0, low ? 0 : 1.9 * Math.exp(-age * 5));
    const reveal = Math.min(1, age / routeTuning.draw);
    rose.scale.setScalar(low ? 4 : (1 - (1 - reveal) ** 3) * (4.6 + Math.sin(age * 12) * .23));
  }

  draw(
    g: Game,
    camera: T.Camera,
    low: boolean,
    motion: RenderMotion,
    blend: number,
  ) {
    this.used = 0;
    this.inverse.copy(camera.quaternion).invert();
    if (g.player.characterId === "el_cartografo") this.drawRoute(g, camera, motion.time, blend, low);
    const state = g.rangedInk;
    const p = motion;
    const bow = g.build.weapons.bow;
    const disc = g.build.weapons.disc;
    const time = g.time;
    if (bow) {
      const cast = state.bow;
      const spec = weapons.bow;
      const art = rangedArt.bow[cast?.level ?? bow - 1];
      this.texture(rangedArt.arrow.url);
      const angle = cast?.angle ?? state.bowAngle;
      const muzzle = cast?.muzzleReach ?? 0.9;
      const start = bowOrigin(p, angle, muzzle);
      this.texture(rangedArt.formation);
      const charge = cast
        ? bowChargePose(time - cast.starts, cast.shots)
        : undefined;
      const pull = charge?.progress ?? 0;
      const recoil = low
        ? 0
        : Math.max(0, 1 - (time - state.lastArrowAt) / spec.recoil);
      const drift = low || cast ? 0 : Math.sin(p.time * 3.6) * 0.065;
      if (charge) this.drawFormation(camera, start, angle, charge);
      // The cartographer carries the bow in every frame of the supplied sheet.
      if (g.player.characterId !== "el_cartografo") {
        const bowQuad = this.picture(art);
        const width = 2.21 * art.aspect * (1 + pull * 0.075);
        const height = 2.21 * (1 - pull * 0.052);
        bowQuad.position.set(start.x, bowHeight + 0.07 + drift, start.z);
        this.face(bowQuad, camera, angle, bowRoll);
        const nock = -tipFromTail + stringDraw - recoil * 0.23;
        bowQuad.translateX(
          nock * Math.cos(bowRoll) + (0.5 - art.string[0]) * width,
        );
        bowQuad.translateY(
          -nock * Math.sin(bowRoll) + (art.string[1] - 0.5) * height,
        );
        bowQuad.scale.set(width, height, 1);
        bowQuad.renderOrder = heldWeaponOrder;
      }
    }

    for (const a of state.arrows) {
      const x = T.MathUtils.lerp(a.previous.x, a.x, blend);
      const z = T.MathUtils.lerp(a.previous.z, a.z, blend);
      const arrow = this.picture(rangedArt.arrow);
      arrow.position.set(x, bowHeight + 0.07, z);
      this.face(arrow, camera, a.angle);
      const length = T.MathUtils.lerp(
        formationSize * 0.85,
        1.73,
        Math.min(1, a.distance / 2.1),
      );
      const height = (length / rangedArt.arrow.aspect) * (a.width / weapons.bow.levels[a.level].width);
      const [tipU, tipV] = rangedArt.arrow.tip;
      arrow.translateX((0.5 - tipU) * length);
      arrow.translateY((tipV - 0.5) * height);
      arrow.scale.set(length, height, 1);
      if (low) continue;
      const trail = Math.min(a.distance, a.width > 0.26 ? 2.8 : 1.6);
      this.stroke(
        { x: x - Math.cos(a.angle) * trail, z: z - Math.sin(a.angle) * trail },
        { x, z },
        bowHeight + 0.01,
        a.width * 1.8,
        0.64,
      );
    }

    for (const echo of state.echoes) {
      if (!echo.fired) continue;
      const age = T.MathUtils.clamp(
        (time - echo.at) / weapons.bow.echoLife,
        0,
        1,
      );
      const seen: Point[] = [];
      for (const track of echo.tracks) {
        if (
          seen.some(
            (from) =>
              Math.hypot(track.from.x - from.x, track.from.z - from.z) < 0.15,
          )
        )
          continue;
        seen.push(track.from);
        this.stroke(
          track.from,
          track,
          0.15,
          echo.width * (1 + age),
          0.9 * (1 - age),
        );
      }
    }

    if (disc && !state.discs.length) {
      const art = rangedArt.disc[disc - 1];
      const quad = this.picture(art);
      const companion = g.build.weapons.pistols
        ? pistolCompanionSlots[1]
        : undefined;
      quad.position.set(
        p.x + (companion?.x ?? -1.16),
        0.88,
        p.z + (companion?.z ?? 0.28),
      );
      quad.rotation.set(-Math.PI / 2, 0, low ? 0 : p.time * 2.2);
      quad.scale.set(1.36 * art.aspect, 1.36, 1);
      quad.renderOrder = heldWeaponOrder;
    }
    for (const d of state.discs) {
      const art = rangedArt.disc[d.level];
      const quad = this.picture(art);
      const x = T.MathUtils.lerp(d.previous.x, d.x, blend);
      const z = T.MathUtils.lerp(d.previous.z, d.z, blend);
      const spin = T.MathUtils.lerp(d.previousSpin, d.spin, blend);
      quad.position.set(x, 0.74, z);
      quad.rotation.set(-Math.PI / 2, 0, spin);
      const size = d.radius * 2.22;
      quad.scale.set(size * art.aspect, size, 1);
      if (low) continue;
      if (d.stage === "spin") {
        this.stroke(
          {
            x: x + Math.cos(spin) * d.radius,
            z: z + Math.sin(spin) * d.radius,
          },
          {
            x: x + Math.cos(spin + 1) * d.radius,
            z: z + Math.sin(spin + 1) * d.radius,
          },
          0.67,
          0.23,
          0.62,
        );
      } else {
        this.stroke(
          {
            x: x - (d.x - d.previous.x) * 3.4,
            z: z - (d.z - d.previous.z) * 3.4,
          },
          { x, z },
          0.64,
          d.radius * 0.57,
          0.43,
        );
      }
    }

    for (let i = this.used; i < this.quads.length; i++)
      this.quads[i].visible = false;
  }

  dispose() {
    this.root.removeFromParent();
    for (const quad of this.quads) quad.material.dispose();
    for (const texture of this.textures.values()) texture.dispose();
    this.compass.dispose();
    this.thread.dispose();
    this.strokeMap.dispose();
    this.plane.dispose();
  }
}
