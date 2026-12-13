import { renderX, renderZ } from "./render-motion";
import * as T from "three";
import type { Game } from "./model";
import { archiveCanvas, archiveRandom, archiveTexture } from "./archive-paper";
import { weaponFeedback, type CombatCue } from "./feedback";

const SPARK_CAP = 384;
const TRAIL_CAP = 108;
const RING_CAP = 28;
const NUMBER_CAP = 26;
const SPLASH_CAP = 5;

const palette = {
  hit: 0xffc875,
  "ink-hit": 0xf6eee1,
  impact: 0xffe5bd,
  death: 0x3c2930,
  boss: 0xffdeb1,
  pickup: 0xead6ae,
  heal: 0xbddda6,
  hurt: 0xf68cb2,
  burst: 0xffb568,
} as const;

function splashTexture() {
  const ctx = archiveCanvas(128, 128);
  const random = archiveRandom(712903);
  ctx.lineCap = "round";
  for (let i = 0; i < 24; i++) {
    const angle = i * 2.39996;
    const radius = (i < 13 ? 43 : 32) + random() * 11;
    ctx.strokeStyle = i % 3 === 0 ? "#ffe7b8" : i % 3 === 1 ? "#aaa2a0" : "#312131";
    ctx.lineWidth = 1.4 + random() * 4.4;
    ctx.beginPath();
    ctx.arc(64 + Math.sin(angle) * 3, 64, radius, angle, angle + 0.16 + random() * 0.42);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    const angle = i * 2.39996;
    const distance = 28 + random() * 30;
    ctx.fillStyle = i % 3 ? "#2d1e2d" : "#fff0d2";
    ctx.beginPath();
    ctx.ellipse(64 + Math.cos(angle) * distance, 64 + Math.sin(angle) * distance,
      1.8 + random() * 4.3, 1 + random() * 1.7, angle, 0, Math.PI * 2);
    ctx.fill();
  }
  return archiveTexture(ctx);
}

export class FeedbackView {
  private readonly sparks: T.InstancedMesh;
  private readonly trails: T.InstancedMesh;
  private readonly rings: T.InstancedMesh;
  private readonly splashes: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  private readonly labels = document.createElement("div");
  private readonly numbers: HTMLSpanElement[] = [];
  private readonly numberX = new Float32Array(NUMBER_CAP);
  private readonly numberY = new Float32Array(NUMBER_CAP);
  private readonly instance = new T.Object3D();
  private readonly tint = new T.Color();
  private readonly screen = new T.Vector3();

  constructor(scene: T.Scene) {
    this.sparks = this.instances(
      scene,
      new T.OctahedronGeometry(1),
      SPARK_CAP,
      0.82,
    );
    this.trails = this.instances(
      scene,
      new T.OctahedronGeometry(1),
      TRAIL_CAP,
      0.26,
    );
    this.rings = this.instances(
      scene,
      new T.RingGeometry(0.88, 1, 28),
      RING_CAP,
      0.46,
    );
    this.splashes = this.instances(scene, new T.PlaneGeometry(1, 1), SPLASH_CAP, 0.79, splashTexture());
    this.splashes.renderOrder = -0.2;
    this.labels.className = "combat-feedback";
    this.labels.setAttribute("aria-hidden", "true");
    document.querySelector("#game")?.after(this.labels);
    for (let i = 0; i < NUMBER_CAP; i++) {
      const label = document.createElement("span");
      label.hidden = true;
      this.labels.append(label);
      this.numbers.push(label);
    }
  }

  private instances<G extends T.BufferGeometry>(
    scene: T.Scene,
    geometry: G,
    cap: number,
    opacity: number,
    map: T.Texture | null = null,
  ) {
    const mesh = new T.InstancedMesh(
      geometry,
      new T.MeshBasicMaterial({
        color: 0xffffff,
        map,
        transparent: true,
        opacity,
        depthWrite: false,
        toneMapped: false,
      }),
      cap,
    );
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  }

  private put(
    mesh: T.InstancedMesh,
    i: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    color: number,
    angle = 0,
    floor = false,
  ) {
    this.instance.position.set(x, y, z);
    this.instance.rotation.set(floor ? -Math.PI / 2 : 0, floor ? 0 : angle, floor ? angle : 0);
    this.instance.scale.set(sx, sy, sz);
    this.instance.updateMatrix();
    mesh.setMatrixAt(i, this.instance.matrix);
    mesh.setColorAt(i, this.tint.setHex(color));
  }

  private commit(mesh: T.InstancedMesh, count: number) {
    mesh.count = count;
    if (!count) return;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  private number(index: number, cue: CombatCue, age: number, camera: T.Camera) {
    const drift = Math.sin(cue.seed * 2.4) * age * 1.12;
    this.screen.set(cue.x + drift, 1.03 + (1 - Math.exp(-age * 5)) * 1.43, cue.z).project(camera);
    if (Math.abs(this.screen.x) > 1 || Math.abs(this.screen.y) > 1)
      return false;
    const x = (this.screen.x + 1) * innerWidth * 0.5;
    let y = (1 - this.screen.y) * innerHeight * 0.5;
    // Leave room for a second line while keeping damage numbers sparse.
    for (let i = 0; i < index; i++) {
      if (
        Math.abs(x - this.numberX[i]) >= 26 ||
        Math.abs(y - this.numberY[i]) >= 17
      )
        continue;
      y = this.numberY[i] - 18;
      break;
    }
    for (let i = 0; i < index; i++) {
      if (
        Math.abs(x - this.numberX[i]) < 26 &&
        Math.abs(y - this.numberY[i]) < 17
      )
        return false;
    }
    if (y < 12) return false;
    this.numberX[index] = x;
    this.numberY[index] = y;
    const label = this.numbers[index];
    label.hidden = false;
    const value = (cue.kind === "heal" ? "+" : "") + Math.max(1, Math.round(cue.amount));
    if (label.textContent !== value) label.textContent = value;
    const heavy = cue.amount >= weaponFeedback.heavyDamage;
    label.classList.toggle("ink-damage", cue.kind === "ink-hit");
    label.classList.toggle("healing-number", cue.kind === "heal");
    label.classList.toggle("heavy-damage", heavy);
    label.style.opacity = String(Math.min(1, (0.58 - age) * 5.5));
    label.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${1 + (heavy ? 0.14 : 0) + Math.max(0, 0.1 - age) * (heavy ? 4.8 : 3)})`;
    return true;
  }

  draw(g: Game, camera: T.Camera, low: boolean, blend: number, time: number) {
    let sparks = 0,
      rings = 0,
      marks = 0,
      labels = 0,
      trails = 0;
    // Prioritize recent hits when several impacts overlap.
    for (let i = g.feedback.cues.length - 1; i >= 0; i--) {
      const cue = g.feedback.cues[i];
      const age = Math.max(0, time - cue.at);
      const hit =
        cue.amount > 0 && (cue.kind === "hit" || cue.kind === "ink-hit" || cue.kind === "heal");
      if (
        !low &&
        hit &&
        age < 0.58 &&
        labels < NUMBER_CAP &&
        this.number(labels, cue, age, camera)
      )
        labels++;

      const impact = cue.kind === "impact";
      if (impact && !low && age < weaponFeedback.markDuration && marks < SPLASH_CAP) {
        const progress = age / weaponFeedback.markDuration;
        const expand = 1 - (1 - progress) ** 3;
        const retreat = progress > 0.63 ? (progress - 0.63) / 0.37 : 0;
        const size = (0.85 + expand * (1.05 + cue.amount * 2.1)) * (1 - retreat * retreat);
        this.put(this.splashes, marks++, cue.x, 0.17, cue.z, size, size * 0.78,
          1, 0xffffff, cue.seed * 0.81 + progress * 0.39, true);
      }
      const death = cue.kind === "death" || cue.kind === "boss";
      if (death && age < 0.34 && rings < RING_CAP) {
        const progress = age / 0.34;
        const size = (0.33 + progress * 1.25) * (cue.kind === "boss" ? 2.1 : 1);
        const width = 0.78 + Math.sin(progress * Math.PI) * 0.22;
        this.put(
          this.rings,
          rings++,
          cue.x,
          0.16,
          cue.z,
          size,
          size * width,
          1,
          palette[cue.kind],
          0,
          true,
        );
      }

      const lifetime = death ? 0.52 : impact ? 0.39 : 0.3;
      const fade = 1 - age / lifetime;
      if (fade <= 0) continue;
      const count = impact
        ? low ? 2 : 5 + Math.round(cue.amount * 10)
        : low
        ? death
          ? 4
          : 2
        : cue.kind === "boss"
          ? 24
          : death
            ? 12
            : hit
              ? 5
              : 8;
      const color =
        cue.kind === "pickup" && cue.amount ? 0xffbd69 : palette[cue.kind];
      for (let j = 0; j < count && sparks < SPARK_CAP; j++) {
        const seed = cue.seed * 1.71 + j * 2.39996;
        const speed = (impact ? 4 + cue.amount * 3.5 : death ? 4 : 2.65) + (j % 4) * 0.55;
        const radius = Math.max(0.02, age * speed * (1 - age * 0.7));
        const height =
          0.45 + Math.max(0, age * (2.3 + (j % 3) * 0.9) - age * age * 4.8);
        const size = (impact ? 0.12 + cue.amount * 0.09 : death ? 0.14 : 0.095) * (0.7 + (j % 3) * 0.23) * fade;
        this.put(
          this.sparks,
          sparks++,
          cue.x + Math.cos(seed) * radius,
          height,
          cue.z + Math.sin(seed) * radius,
          size * (impact ? 2.3 : 1.4),
          size,
          size,
          death && j % 4 === 0 ? 0xeed9b4 : (cue.kind === "ink-hit" || impact) && j % 3 === 0 ? 0x473951 : color,
          -seed,
        );
      }
    }

    if (!low)
      for (const shot of g.shots) {
        if (shot.hostile || trails >= TRAIL_CAP) continue;
        const speed = Math.hypot(shot.vx, shot.vz);
        if (!speed) continue;
        const age = shot.age ?? 0;
        const length = Math.min(0.68, age * speed * 0.65);
        const angle = Math.atan2(shot.vx, shot.vz);
        const distance = length + 0.16;
        this.put(
          this.trails,
          trails++,
          renderX(shot, blend) - (shot.vx / speed) * distance,
          0.68,
          renderZ(shot, blend) - (shot.vz / speed) * distance,
          0.065,
          0.065,
          length,
          shot.ink ? (shot.ink === "black" ? 0x9385b2 : 0xe9e1f9) : 0xffb162,
          angle,
        );
      }
    for (let i = labels; i < NUMBER_CAP; i++) this.numbers[i].hidden = true;
    this.commit(this.sparks, sparks);
    this.commit(this.rings, rings);
    this.commit(this.splashes, marks);
    this.commit(this.trails, trails);
  }

  dispose() {
    this.labels.remove();
    this.splashes.material.map?.dispose();
    for (const mesh of [this.sparks, this.rings, this.trails, this.splashes]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      (mesh.material as T.Material).dispose();
    }
  }
}
