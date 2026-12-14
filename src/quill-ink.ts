import * as T from "three";
import { archiveCanvas, archiveTexture } from "./archive-paper";
import type { InkSource } from "./boss-motion";
import { C, clamp } from "./config";

const beads = 12;
const delay = (id: number) => ((id * 37) % 101) * 0.0018;

export function melt(source: InkSource, progress: number) {
  return clamp((progress - delay(source.id)) / 0.22, 0, 1);
}

export function inkTexture() {
  const ctx = archiveCanvas(128, 96);
  ctx.fillStyle = "#160e18";
  ctx.strokeStyle = "#e8bc85";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(2, 48);
  ctx.bezierCurveTo(35, 45, 53, 4, 82, 5);
  ctx.bezierCurveTo(142, 3, 139, 90, 84, 91);
  ctx.bezierCurveTo(48, 93, 43, 54, 2, 48);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#552331";
  ctx.beginPath();
  ctx.moveTo(46, 60);
  ctx.quadraticCurveTo(92, 93, 117, 55);
  ctx.quadraticCurveTo(99, 113, 46, 60);
  ctx.fill();
  ctx.fillStyle = "#ffe9c5";
  for (const [x, y, r] of [
    [88, 17, 11],
    [67, 21, 4],
  ]) {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.4, -0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  return archiveTexture(ctx);
}

// One batch for the puddles, airborne threads, satellite beads and loaded nib.
export class QuillInk {
  private readonly drops = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
    C.enemyCap * (beads + 1) + 1,
  );
  private readonly wet = new T.Color(0xffffff);
  private readonly dark = new T.Color(0x302132);
  private readonly pose = new T.Object3D();
  private readonly facing = new T.Quaternion();

  constructor(scene: T.Scene) {
    this.drops.frustumCulled = false;
    this.drops.renderOrder = 0.32;
    this.drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.drops.count = 0;
    scene.add(this.drops);
  }

  reset() {
    this.drops.count = 0;
  }

  private drop(x: number, y: number, z: number, angle: number, length: number, width: number, tail = false) {
    const pose = this.pose;
    pose.position.set(x, y, z);
    pose.quaternion.copy(this.facing);
    pose.rotateZ(angle);
    pose.scale.set(length, width, 1);
    pose.updateMatrix();
    this.drops.setColorAt(this.drops.count, tail ? this.dark : this.wet);
    this.drops.setMatrixAt(this.drops.count++, pose.matrix);
  }

  draw(sources: InkSource[], progress: number, nib: T.Vector3, up: T.Vector3) {
    if (!this.drops.material.map) {
      this.drops.material.map = inkTexture();
      this.drops.material.needsUpdate = true;
    }
    this.pose.rotation.set(Math.atan2(up.z, up.y), 0, 0);
    this.facing.copy(this.pose.quaternion);
    const count = sources.length > 36 ? 5 : beads;
    for (const s of sources) {
      const collapse = melt(s, progress);
      if (!collapse) continue;
      const age = progress - delay(s.id);
      const pool = collapse * clamp(1 - (age - 0.24) / 0.23, 0, 1);
      if (pool > 0) this.drop(s.x, 0.08, s.z, 0, 1.88 * pool, 0.56 * pool);
      const dx = nib.x - s.x,
        dz = nib.z - s.z;
      const dy = (nib.y - 0.08) * up.y + dz * up.z;
      const bend = 1.15 + (s.id % 5) * 0.43;
      const curl = Math.sin(s.id * 7) * 2.3;
      for (let i = count - 1; i >= 0; i--) {
        const t = (age - 0.17 - i * (0.115 / (count - 1))) / 0.53;
        if (t <= 0 || t >= 1) continue;
        const u = t * t * (1.6 - 0.6 * t);
        const arc = 4 * u * (1 - u);
        const slope = 4 - 8 * u;
        const angle = Math.atan2(dy + slope * bend, dx + slope * curl);
        const scale = Math.min(1, t * 7, (1 - t) * 13) * (count < beads ? 0.73 : 1);
        const tail = i / (count - 1);
        const width = scale * (i === 0 ? 0.68 : 0.34 * (1 - tail) + 0.07);
        const length = i === 0 ? 1.24 * scale : i >= count - 2 ? width * 1.45 : width + scale * 0.6;
        this.drop(
          s.x + dx * u + arc * curl,
          0.08 + (nib.y - 0.08) * u + up.y * arc * bend,
          s.z + dz * u + up.z * arc * bend,
          angle,
          length,
          width,
          i > 0 && i < count - 2,
        );
      }
    }
    const load = clamp((progress - 0.48) * 2.35, 0, 1) * Math.min(1, (1.12 - progress) * 8);
    if (load > 0) this.drop(nib.x, nib.y, nib.z, -Math.PI / 2, load * 1.62, load * 1.09);
    if (this.drops.instanceColor) this.drops.instanceColor.needsUpdate = true;
    this.drops.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.drops.removeFromParent();
    this.drops.material.map?.dispose();
    this.drops.material.dispose();
    this.drops.geometry.dispose();
    this.drops.dispose();
  }
}
