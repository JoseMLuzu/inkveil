import * as T from "three";
import { C, clamp, dist } from "./config";
import { inkTexture } from "./quill-ink";
import { bossRules as rules, techniques } from "./boss-config";
import type { BossCast } from "./boss-attacks";

// Glossy droplets share one draw call. All positions are analytic, including
// the falling tails, so pausing or changing the effects setting needs no cleanup.
export class BossInk {
  private readonly drops = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: inkTexture(),
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
    4 * C.shotCap + 256,
  );
  private readonly pose = new T.Object3D();
  private readonly rotation = new T.Quaternion();
  private low = false;

  constructor(scene: T.Scene) {
    this.drops.frustumCulled = false;
    this.drops.renderOrder = 0.12;
    this.drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(this.drops);
  }

  private bead(x: number, y: number, z: number, angle: number, length: number, width: number) {
    if (width < 0.025 || this.drops.count >= this.drops.instanceMatrix.count) return;
    const p = this.pose;
    p.position.set(x, y, z);
    p.quaternion.copy(this.rotation);
    p.rotateZ(angle);
    p.scale.set(length, width, 1);
    p.updateMatrix();
    this.drops.setMatrixAt(this.drops.count++, p.matrix);
  }

  // Local offsets follow the projectile tangent, never its decorative tip.
  trail(x: number, y: number, z: number, angle: number, age: number, heavy: boolean) {
    const r = heavy ? 1 : 0.64;
    const size = r * clamp(age * 7, 0, 1);
    if (heavy) this.bead(x, y, z, angle, 1.16, 0.79);
    if (this.low) return;
    const dx = Math.cos(angle),
      dy = Math.sin(angle);
    for (let i = 0; i < 3; i++) {
      const phase = (age * 3.7 + i / 3) % 1;
      const d = 0.34 + size * (phase * 1.62);
      const w = size * (0.38 - 0.31 * phase);
      const curl = Math.sin(age * 12 - 4 * phase) * phase * 0.17;
      this.bead(
        x - dx * d - dy * curl,
        y - dy * d + dx * curl - 0.16 * phase ** 2,
        z,
        angle,
        w * (phase < 0.48 ? 3.2 : 1.6),
        w,
      );
    }
  }

  splash(x: number, z: number, time: number, size: number, count = 14) {
    if (this.low || time < 0 || time > 0.62) return;
    for (let i = 0; i < count; i++) {
      const a = i * 2.4 + x + z;
      const u = time / (0.32 + (i % 6) * 0.06);
      if (u >= 1) continue;
      const dx = Math.cos(a),
        dz = Math.sin(a);
      const reach = size * (0.65 + 0.14 * (i % 5));
      const h = size * (0.32 + (i % 4) * 0.17);
      const w = (0.08 + (i % 5) * 0.04) * (1 - u ** 3);
      this.bead(
        x + dx * reach * u,
        0.1 + 4 * h * u * (1 - u),
        z + dz * reach * u,
        Math.atan2(4 * h * (1 - 2 * u) - dz * reach, dx * reach),
        w * (3 - 1.8 * u),
        w,
      );
    }
  }

  begin(c: BossCast | undefined, camera: T.Camera, low: boolean) {
    this.drops.count = 0;
    this.rotation.copy(camera.quaternion);
    this.low = low;
    if (!c || low) return;
    const { id, origin: o, age } = c;
    const t = age - techniques[id].hit;
    if (id < 3 && t < 0) {
      const r = Math.min(1, age * 2);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        const u = (age * 1.3 + i / 9) % 1;
        const w = Math.sin(u * Math.PI) * 0.23 * r;
        this.bead(
          o.x + Math.cos(a) * (2 - u),
          0.18 + u * 1.6,
          o.z + Math.sin(a) * 1.3,
          Math.PI / 2 + Math.cos(a) * 0.5,
          w * 2.8,
          w,
        );
      }
    }
    if (id === 0 && t >= 0 && t < 0.8) {
      const length = dist(o, c.end);
      for (let i = 0; i < length; i += 1.12)
        this.splash(o.x + i * Math.cos(c.angle), o.z + i * Math.sin(c.angle), t - i * 0.006, 1.55, 6);
    }
    if (id === 1 && t >= 0 && t < 0.62) {
      for (const side of [-1, 1])
        for (let z = -C.arena; z < C.arena; z += 1.8)
          this.splash(c.safeX + side * (rules.safeHalfWidth + 0.42), z, t, 1.75, 4);
    }
    if (id === 3)
      for (let wave = 0; wave < 3; wave++) this.splash(o.x, o.z, t - wave * rules.waveGap, 2.4, 10);
    if (id === 5)
      for (const arc of c.arcs)
        for (let i = 0; i < 16; i++) {
          const a = arc.angle + (rules.arcSpan * i) / 16;
          this.splash(o.x + Math.cos(a) * arc.radius, o.z + Math.sin(a) * arc.radius, t - i * 0.009, 1, 3);
        }
  }

  commit() {
    if (this.drops.count) this.drops.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.drops.removeFromParent();
    this.drops.geometry.dispose();
    this.drops.material.map?.dispose();
    this.drops.material.dispose();
    this.drops.dispose();
  }
}
