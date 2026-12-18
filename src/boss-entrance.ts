import * as T from "three";
import quillUrl from "/assets/intro/pluma.png?url";
import { quill } from "./assets/pluma-gota.json";
import { archiveCanvas, archiveRandom, archiveTexture } from "./archive-paper";
import type { InkSource } from "./boss-motion";
import { QuillInk } from "./quill-ink";
import { clamp } from "./config";

// A single wet stroke climbs the sprite in alternating passes. Work in
// unflipped quad UVs so the nib always follows the visible edge of the ink.
export const drawBossInk = `
  if (pen.z < 1.0) {
    vec2 p = bossUV;
    float grain = fract(sin(dot(floor(p * 260.0), vec2(37.1, 79.4))) * 4375.5);
    float ragged = .009 * sin(p.x * 61.0) + .016 * grain + .006 * sin(p.x * 143.0);
    float behind = smoothstep(-.08, .06, (pen.x - p.x) * pen.w);
    float edge = pen.y + .145 * (behind - .5) + ragged;
    float wet = edge - p.y;
    float brush = 1.0 - smoothstep(.028, .046, abs(wet));
    float tail = 1.0 - smoothstep(.03, .36, abs(p.x - pen.x));
    float stroke = brush * tail * (.48 + .52 * grain);
    diffuseColor.a = max(stroke, diffuseColor.a * smoothstep(-.005, .005, wet));
    vec3 ink = mix(vec3(.009,.004,.009), vec3(.42,.25,.12), step(.91, grain));
    diffuseColor.rgb = mix(ink, diffuseColor.rgb, smoothstep(.06, .28, wet));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.98,.75,.43), stroke * step(.023, wet));
  }
`;

function sealTexture() {
  const ctx = archiveCanvas(384, 384);
  const random = archiveRandom(1028);
  ctx.translate(192, 192);
  for (let i = 0; i < 32; i++) {
    ctx.strokeStyle = i % 3 ? "#25141bef" : "#862a23cc";
    ctx.beginPath();
    const a = random() * 6.28;
    ctx.arc(0, 0, 126 + random() * 22, a, a + 0.3 + random() * 2);
    ctx.lineWidth = 0.7 + random() * 4;
    ctx.stroke();
  }
  for (let i = 0; i < 70; i++) {
    ctx.rotate(2.4);
    ctx.fillStyle = i % 4 ? "#231319" : "#732023";
    ctx.beginPath();
    ctx.ellipse(115 + random() * 60, 0, 1 + random() ** 3 * 14, 0.8 + random() * 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return archiveTexture(ctx);
}

export class BossEntrance {
  readonly pen = { value: new T.Vector4(0, 0, 1, 1) };
  private readonly feather = new T.Sprite(
    new T.SpriteMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      fog: false,
    }),
  );
  private readonly seal = new T.Mesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  );

  private readonly ink: QuillInk;

  constructor(scene: T.Scene) {
    this.ink = new QuillInk(scene);
    this.feather.center.set(quill.nibPivot[0] / quill.size[0], 1 - quill.nibPivot[1] / quill.size[1]);
    this.feather.renderOrder = 0.35;
    this.seal.rotation.x = -Math.PI / 2;
    this.reset();
    scene.add(this.feather, this.seal);
  }

  prepare(loader: T.TextureLoader) {
    if (this.feather.material.map) return;
    this.feather.material.map = loader.load(quillUrl);
    this.feather.material.map.colorSpace = T.SRGBColorSpace;
    this.seal.material.map = sealTexture();
  }

  reset() {
    this.feather.visible = this.seal.visible = false;
    this.ink.reset();
    this.pen.value.z = 1;
  }

  draw(
    x: number,
    z: number,
    center: T.Vector3,
    up: T.Vector3,
    size: number,
    progress: number,
    low: boolean,
    sources: InkSource[],
    absorption: number,
    width = size,
  ) {
    const t = clamp((progress - 0.08) / 0.84, 0, 1);
    const angle = t * Math.PI * 6;
    const u = low ? 0.5 : 0.5 - 0.34 * Math.cos(angle);
    const v = -0.09 + t * 1.2;
    this.pen.value.set(u, v, t, low ? 0 : Math.sin(angle));
    const gathering = absorption < 1;
    const rise = Math.sin(Math.PI * Math.min(1, absorption ** 1.55));
    this.seal.visible = true;
    this.seal.position.set(x, 0.06, z);
    this.seal.scale.setScalar(size * (low ? 1 : 0.65 + 0.48 * Math.sin((progress * Math.PI) / 2)));
    this.seal.rotation.z = low ? 0 : 0.55 * (1 - progress) ** 2;
    this.seal.material.opacity = Math.min(0.84, absorption * 3, (1 - progress) * 6);
    if (low || !this.feather.material.map?.image) return;
    this.feather.visible = true;
    const retreat = clamp((progress - 0.88) / 0.12, 0, 1);
    this.feather.position.copy(center).addScaledVector(up, (v - 0.5) * size + retreat * 0.8);
    this.feather.position.x += (u - 0.5) * width + retreat + rise * size * 0.34;
    if (gathering) this.feather.position.addScaledVector(up, size * (0.55 * rise + 0.22 * (1 - absorption)));
    if (absorption < 1.12 && sources.length) this.ink.draw(sources, absorption, this.feather.position, up);
    this.feather.scale.set(3.45, (3.45 * quill.size[1]) / quill.size[0], 1);
    this.feather.material.rotation = 0.12 - 0.25 * Math.sin(angle) + retreat * 0.36;
    this.feather.material.opacity = Math.min(1, absorption * 9, 1 - retreat);
  }

  dispose() {
    this.ink.dispose();
    this.seal.geometry.dispose();
    for (const part of [this.feather, this.seal]) {
      part.removeFromParent();
      part.material.map?.dispose();
      part.material.dispose();
    }
  }
}
