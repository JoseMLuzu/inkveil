import * as T from "three";
import { archiveCanvas, archiveTexture } from "./archive-paper";
import { archiveSketches, archiveSites, memoryVisibility, mothPose } from "./archive-stage";
import { archiveSurfaceY } from "./archive-depth";

const roosts = [...archiveSketches, ...archiveSites];
const count = roosts.length * 3;

function wingTexture() {
  const ctx = archiveCanvas(96, 144);
  const outline = new Path2D("M1 68 Q19 29 87 6 Q103 45 53 74 Q76 105 32 132 L20 113 Z");
  const paper = ctx.createLinearGradient(2, 62, 79, 36);
  paper.addColorStop(0, "#563838");
  paper.addColorStop(.34, "#bd8b69");
  paper.addColorStop(.65, "#f4dfb4");
  paper.addColorStop(1, "#c5a784");
  ctx.fillStyle = paper;
  ctx.fill(outline);
  ctx.strokeStyle = "#422b2a";
  ctx.lineWidth = 6;
  ctx.stroke(outline);
  ctx.clip(outline);
  ctx.lineWidth = 2;
  ctx.stroke(new Path2D("M1 68 L89 5 L47 76 L1 68 L55 74 L26 132 Z M1 68 L88 41"));
  ctx.fillStyle = "#8a392b";
  ctx.fill(new Path2D("M10 89 L55 72 L35 122 Z M25 64 L85 23 L57 58 Z"));
  return archiveTexture(ctx);
}

export class ArchiveMoths {
  private readonly pose = new T.Object3D();
  private readonly wings = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1.5).translate(.5, 0, 0),
    new T.MeshBasicMaterial({
      map: wingTexture(), side: T.DoubleSide, transparent: true, depthWrite: false,
      alphaTest: .08, fog: false,
    }), count * 2,
  );
  private readonly shade: T.InstancedMesh;

  constructor(root: T.Group, shadow: T.Texture) {
    this.shade = new T.InstancedMesh(new T.PlaneGeometry(),
      new T.MeshBasicMaterial({ map: shadow, color: 0x39231d, transparent: true, depthWrite: false, opacity: .6 }),
      count);
    this.wings.renderOrder = -2;
    this.shade.renderOrder = -3;
    for (const mesh of [this.wings, this.shade]) {
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      root.add(mesh);
    }
  }

  draw(time: number, x: number, z: number, low: boolean) {
    this.wings.visible = this.shade.visible = !low;
    if (low) return;
    const pose = this.pose;
    for (let i = 0; i < count; i++) {
      const site = roosts[Math.floor(i / 3)];
      const near = memoryVisibility(x, z, site);
      const flight = mothPose(time, near, i);
      const px = site.x + flight.x, pz = site.z + flight.z;
      const floor = archiveSurfaceY(px, pz);
      const size = .35 + (i % 3) * .084;
      pose.position.set(px + flight.height * .29, floor + .053, pz + flight.height * .14);
      pose.rotation.set(-Math.PI / 2, 0, -flight.heading);
      pose.scale.set(size * 2.7, size * 1.54, 1);
      pose.updateMatrix();
      this.shade.setMatrixAt(i, pose.matrix);
      pose.position.set(px, floor + flight.height, pz);
      for (let side = 0; side < 2; side++) {
        // Rotate the plane about its inner edge, then yaw both halves together.
        pose.rotation.set(-Math.PI / 2, -flight.heading, side ? Math.PI - flight.flap : flight.flap, "YZX");
        pose.scale.set(size, size, 1);
        pose.updateMatrix();
        this.wings.setMatrixAt(i * 2 + side, pose.matrix);
      }
    }
    this.wings.instanceMatrix.needsUpdate = this.shade.instanceMatrix.needsUpdate = true;
  }
}
