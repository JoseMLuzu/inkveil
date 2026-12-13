import { ArchiveMoths } from "./archive-moths";
import * as T from "three";
import { archiveCanvas, archiveRandom, archiveTexture } from "./archive-paper";
import { archivePoint } from "./archive-layout";
import { archiveSurfaceY } from "./archive-depth";

const anchors = [
  [0.19, 0.31],
  [0.34, 0.23],
  [0.75, 0.28],
  [0.87, 0.34],
  [0.79, 0.76],
  [0.23, 0.79],
  [0.115, 0.55],
  [0.336, 0.398],
  [0.658, 0.654],
  [0.556, 0.29],
] as const;

function loosePaper() {
  const ctx = archiveCanvas(160, 128);
  const random = archiveRandom(1736);
  ctx.beginPath();
  ctx.moveTo(5, 17);
  ctx.lineTo(31, 12);
  ctx.lineTo(73, 17);
  ctx.lineTo(128, 8);
  ctx.lineTo(153, 25);
  ctx.lineTo(152, 91);
  ctx.lineTo(119, 118);
  ctx.lineTo(96, 112);
  ctx.lineTo(78, 117);
  ctx.lineTo(42, 105);
  ctx.lineTo(11, 112);
  ctx.closePath();
  const paper = ctx.createLinearGradient(8, 0, 152, 124);
  paper.addColorStop(0, "#806050");
  paper.addColorStop(0.24, "#c9ab83");
  paper.addColorStop(0.65, "#ddbf94");
  paper.addColorStop(1, "#a98a6f");
  ctx.fillStyle = paper;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = "#554036";
  ctx.stroke();
  ctx.clip();
  for (let i = 0; i < 460; i++) {
    ctx.fillStyle = i % 3 ? "#49354828" : "#f8dea33d";
    ctx.fillRect(
      random() * 160,
      random() * 128,
      1 + random() * 3,
      0.5 + random(),
    );
  }
  ctx.fillStyle = "#573e494e";
  ctx.font = "italic 15px Georgia";
  ctx.fillText("in fine", 27, 38);
  for (let row = 0; row < 5; row++) {
    ctx.fillRect(25 + row, 48 + row * 10, 34 + random() * 65, 1 + random() * 2);
  }
  return archiveTexture(ctx);
}

function shadow() {
  const ctx = archiveCanvas(48, 48);
  const gradient = ctx.createRadialGradient(24, 24, 1, 24, 24, 24);
  gradient.addColorStop(0, "#fffcf6a0");
  gradient.addColorStop(0.45, "#fffcf67a");
  gradient.addColorStop(1, "#fffcf600");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 48, 48);
  return archiveTexture(ctx);
}

const segments = 14;

class Ribbon {
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private readonly points: T.BufferAttribute;
  private readonly colors: T.BufferAttribute;
  private readonly attach;
  private readonly warm = new T.Color(0x875343);
  private readonly shade = new T.Color(0x4d2d32);
  private readonly tint = new T.Color();

  constructor(
    u: number,
    v: number,
    private readonly length: number,
    private readonly heading: number,
  ) {
    this.attach = archivePoint(u, v);
    const geometry = new T.BufferGeometry();
    this.points = new T.BufferAttribute(
      new Float32Array((segments + 1) * 6),
      3,
    ).setUsage(T.DynamicDrawUsage);
    this.colors = new T.BufferAttribute(
      new Float32Array((segments + 1) * 6),
      3,
    ).setUsage(T.DynamicDrawUsage);
    const triangles = [];
    for (let i = 0; i < segments; i++) {
      const a = 2 * i;
      triangles.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
    geometry.setAttribute("position", this.points);
    geometry.setAttribute("color", this.colors);
    geometry.setIndex(triangles);
    this.mesh = new T.Mesh(
      geometry,
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        vertexColors: true,
        fog: false,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.name = "Cinta del manuscrito";
  }

  draw(time: number, low: boolean) {
    const { x, z } = this.attach;
    const floor = archiveSurfaceY(x, z);
    const phase = low ? 0.2 : time * 1.75;
    const cos = Math.cos(this.heading);
    const sin = Math.sin(this.heading);
    for (let i = 0; i <= segments; i++) {
      const progress = i / segments;
      const along = this.length * progress;
      const rise = Math.sin(Math.PI * progress * 0.83);
      const roll = Math.sin(progress * 6 - phase);
      const bend = Math.sin(progress * 5.3 - phase) * rise * 0.23;
      const width = 0.19 * (1 - 0.7 * progress ** 4);
      const h = 0.06 + floor * (1 - progress) + rise * (0.27 + 0.18 * roll);
      for (let side = 0; side < 2; side++) {
        const cross = (side * 2 - 1) * width;
        const index = i * 2 + side;
        this.points.setXYZ(
          index,
          x + cos * along + sin * (bend + cross),
          h + cross * roll * 0.44,
          z + sin * along - cos * (bend + cross),
        );
        this.tint
          .copy(this.shade)
          .lerp(this.warm, 0.52 + roll * 0.18 + side * 0.14);
        this.colors.setXYZ(index, this.tint.r, this.tint.g, this.tint.b);
      }
    }
    this.points.needsUpdate = this.colors.needsUpdate = true;
  }
}

export class ArchiveDetails {
  private readonly moths: ArchiveMoths;
  private readonly papers: T.InstancedMesh;
  private readonly shadows: T.InstancedMesh;
  private readonly bubbles: T.InstancedMesh;
  private readonly pose = new T.Object3D();
  private readonly ribbons = [
    new Ribbon(0.352, 0.211, 1.45, 0.64),
    new Ribbon(0.703, 0.212, 1.72, 2.48),
  ];
  private readonly pool = archivePoint(0.852, 0.815);
  private readonly fragments = Array.from({ length: anchors.length * 2 }, (_, i) => {
    const random = archiveRandom(51981 + i * 9743);
    const anchor = anchors[i % anchors.length];
    const { x, z } = archivePoint(anchor[0], anchor[1]);
    return {
      x,
      z,
      phase: random(),
      size: 0.4 + random() * 0.46,
      speed: 0.085 + random() * 0.045,
      turn: random() * 6.28,
    };
  });

  constructor(root: T.Group) {
    const paper = new T.PlaneGeometry(1, 0.78, 5, 3);
    const position = paper.attributes.position;
    for (let i = 0; i < position.count; i++) {
      const u = position.getX(i);
      position.setZ(
        i,
        Math.sin(u * 6.8) * 0.085 + Math.abs(position.getY(i)) * 0.27,
      );
    }
    paper.computeVertexNormals();
    this.papers = this.instances(
      root,
      paper,
      new T.MeshStandardMaterial({
        map: loosePaper(),
        alphaTest: 0.34,
        side: T.DoubleSide,
        roughness: 1,
        color: 0xe6d6c1,
        emissive: 0x422d1e,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
      this.fragments.length,
    );
    this.papers.renderOrder = -2;
    const shadowMap = shadow();
    this.moths = new ArchiveMoths(root, shadowMap);
    this.shadows = this.instances(
      root,
      new T.PlaneGeometry(1, 1),
      new T.MeshBasicMaterial({
        map: shadowMap,
        color: 0x4a302f,
        transparent: true,
        depthWrite: false,
        opacity: 0.49,
      }),
      this.fragments.length,
    );
    this.shadows.renderOrder = -3;
    this.bubbles = this.instances(
      root,
      new T.IcosahedronGeometry(1, 1),
      new T.MeshStandardMaterial({
        color: 0x3b2c3c,
        roughness: 0.45,
        metalness: 0.13,
      }),
      7,
    );
    for (const ribbon of this.ribbons) root.add(ribbon.mesh);
  }

  private instances(
    root: T.Group,
    geometry: T.BufferGeometry,
    material: T.Material,
    limit: number,
  ) {
    const batch = new T.InstancedMesh(geometry, material, limit);
    batch.count = 0;
    batch.frustumCulled = false;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(batch);
    return batch;
  }

  draw(time: number, playerX: number, playerZ: number, low: boolean) {
    const pose = this.pose;
    this.moths.draw(time, playerX, playerZ, low);
    const count = low ? 4 : this.fragments.length;
    this.papers.count = this.shadows.count = count;
    for (let i = 0; i < count; i++) {
      const fragment = this.fragments[i];
      const phase = low
        ? fragment.phase
        : (time * fragment.speed + fragment.phase) % 1;
      const arc = Math.sin(phase * Math.PI);
      const wave = fragment.turn + (low ? 0 : time * 1.08);
      const wind = Math.sin(wave) * (low ? 0.23 : 0.62);
      let x = fragment.x + phase * 3.15 - 1.45;
      let z = fragment.z + wind - phase * 1.8;
      const dx = x - playerX;
      const dz = z - playerZ;
      const wake = low ? 0 : Math.max(0, 1 - Math.hypot(dx, dz) / 3.3) * 0.56;
      x += dx * wake;
      z += dz * wake;
      const floor = archiveSurfaceY(x, z);
      const height = 0.14 + arc * (1.55 + wake);
      const size = fragment.size * (low ? .8 : Math.min(1, arc * 4) * (.62 + arc * .57));
      pose.position.set(x, floor + height, z);
      pose.rotation.set(
        -1.13 + Math.sin(wave * 1.2) * 0.39,
        phase * 5.7,
        Math.cos(wave) * 0.46,
      );
      pose.scale.set(size, size, size);
      pose.updateMatrix();
      this.papers.setMatrixAt(i, pose.matrix);
      pose.position.set(x + height * 0.24, floor + 0.046, z - height * 0.19);
      pose.rotation.set(-Math.PI / 2, 0, phase * 4);
      pose.scale.set(
        size * 1.22 + height * 0.19,
        size * 0.72 + height * 0.14,
        1,
      );
      pose.updateMatrix();
      this.shadows.setMatrixAt(i, pose.matrix);
    }
    this.bubbles.count = low ? 0 : 7;
    for (let i = 0; i < this.bubbles.count; i++) {
      const phase = (time * (0.43 + i * 0.031) + i * 0.63) % 1;
      const scale = Math.sin(Math.PI * phase) * (0.1 + (i % 3) * 0.04);
      pose.position.set(
        this.pool.x - phase * 1.85 - i * 0.24,
        0.09 + Math.sin(Math.PI * phase) * (0.5 + i * 0.048),
        this.pool.z + Math.cos(i * 3.2 + phase) * 0.46,
      );
      pose.rotation.set(0.13, i, phase);
      pose.scale.set(scale, scale * (1.05 + phase * 0.75), scale);
      pose.updateMatrix();
      this.bubbles.setMatrixAt(i, pose.matrix);
    }
    this.papers.instanceMatrix.needsUpdate =
      this.shadows.instanceMatrix.needsUpdate =
      this.bubbles.instanceMatrix.needsUpdate =
        true;
    for (const ribbon of this.ribbons) ribbon.draw(time, low);
  }
}
