import * as T from "three";
import type { CutSegment } from "./player-abilities";
import { clamp } from "./config";

const ink = "#1b1514";
const ivory = "#e1cbb1";
const wine = "#512b28";

function texture(ctx: CanvasRenderingContext2D) {
  const result = new T.CanvasTexture(ctx.canvas);
  result.colorSpace = T.SRGBColorSpace;
  result.minFilter = T.LinearFilter;
  result.generateMipmaps = false;
  return result;
}

function canvas(width: number, height: number) {
  const surface = document.createElement("canvas");
  surface.width = width;
  surface.height = height;
  return surface.getContext("2d")!;
}

function noise(seed: number) {
  const n = Math.sin(seed * 78.233 + 17.4) * 43758.5453;
  return n - Math.floor(n);
}

export function dropArt() {
  const ctx = canvas(96, 128);
  ctx.beginPath();
  ctx.moveTo(50, 3);
  ctx.bezierCurveTo(53, 39, 88, 66, 87, 90);
  ctx.bezierCurveTo(85, 137, 8, 140, 9, 88);
  ctx.bezierCurveTo(9, 62, 41, 41, 50, 3);
  ctx.closePath();
  ctx.fillStyle = ink;
  ctx.fill();
  ctx.strokeStyle = wine;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(46, 33);
  ctx.bezierCurveTo(41, 64, 12, 89, 33, 106);
  ctx.bezierCurveTo(21, 84, 49, 59, 46, 33);
  ctx.fillStyle = ivory;
  ctx.fill();
  return texture(ctx);
}

function shardArt() {
  const ctx = canvas(128, 80);
  ctx.beginPath();
  ctx.moveTo(4, 20);
  ctx.quadraticCurveTo(72, 35, 121, 7);
  ctx.lineTo(125, 44);
  ctx.quadraticCurveTo(76, 79, 7, 69);
  ctx.lineTo(17, 49);
  ctx.closePath();
  ctx.fillStyle = "#e1c39a";
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(24, 34 + i * 9);
    ctx.quadraticCurveTo(72, 47 + i * 9, 105, 27 + i * 9);
    ctx.strokeStyle = i === 2 ? wine : "#5b403361";
    ctx.stroke();
  }
  return texture(ctx);
}

function splashArt() {
  const ctx = canvas(384, 384);
  ctx.translate(192, 192);
  for (let ray = 0; ray < 31; ray++) {
    const angle = ray * 2.39996;
    const long = 64 + noise(ray + 5) * 114;
    const wide = 3 + noise(ray + 9) * 15;
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(12, -wide);
    ctx.bezierCurveTo(long * .42, -wide * 1.2, long * .63, wide * .72, long, -1);
    ctx.bezierCurveTo(long * .75, wide, long * .37, wide * .35, 14, wide * 1.5);
    ctx.fillStyle = ray % 7 ? ink : wine;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(10, -wide * .45);
    ctx.quadraticCurveTo(long * .38, -wide * .7, long * .85, -.5);
    ctx.quadraticCurveTo(long * .43, -wide * .14, 10, wide * .23);
    ctx.fillStyle = ivory;
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.ellipse(0, 0, 38, 32, -.1, 0, Math.PI * 2);
  ctx.fillStyle = ink;
  ctx.fill();
  return texture(ctx);
}

export function calligraphyArt(seed: number) {
  const ctx = canvas(384, 80);
  ctx.lineCap = "round";
  for (let i = 0; i < 11; i++) {
    const x = 7 + i * 34;
    const center = 43 + noise(i + seed) * 15;
    ctx.beginPath();
    ctx.moveTo(x, center + 12);
    ctx.bezierCurveTo(x + 5, center + 1, x + 28, center - 32, x + 24, center - 31);
    ctx.bezierCurveTo(x + 16, center - 29, x + 14, center + 16, x + 39, center - 4);
    ctx.lineWidth = 1.9 + 2.5 * noise(i + 31 + seed);
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 24, center + 7);
    ctx.quadraticCurveTo(x + 39, center + 4, x + 48, center - 7);
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = wine;
    ctx.stroke();
  }
  return texture(ctx);
}

const size = 44;

export class UltimateSplash {
  private readonly ground = new T.Mesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({
    map: splashArt(), transparent: true, depthWrite: false, toneMapped: false,
  }));
  private readonly crest = new T.Sprite(new T.SpriteMaterial({
    map: this.ground.material.map, transparent: true, alphaTest: .035, depthWrite: false,
    fog: false, toneMapped: false,
  }));
  private readonly drops = this.sprites(dropArt());
  private readonly paper = this.sprites(shardArt());
  private readonly dummy = new T.Object3D();

  private sprites(map: T.Texture) {
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(), new T.MeshBasicMaterial({
      map, transparent: true, alphaTest: .14, depthWrite: false, toneMapped: false, side: T.DoubleSide,
    }), size);
    mesh.frustumCulled = false;
    mesh.count = 0;
    return mesh;
  }

  constructor(scene: T.Scene) {
    this.drops.renderOrder = this.paper.renderOrder = .28;
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.renderOrder = -1;
    this.ground.visible = this.crest.visible = false;
    scene.add(this.ground, this.crest, this.drops, this.paper);
  }

  clear() {
    this.ground.visible = this.crest.visible = false;
    this.drops.count = this.paper.count = 0;
  }

  anticipation(x: number, z: number, progress: number) {
    this.ground.visible = progress > 0;
    this.ground.position.set(x, .045, z);
    this.ground.scale.setScalar(.6 + progress * 2.5);
    this.ground.rotation.z = progress * 1.3;
    this.ground.material.opacity = .28 + progress * .46;
  }

  trail(x: number, z: number, angle: number, distance: number, time: number, index: number) {
    for (let i = 0; i < 5; i++) {
      const u = (i + .46) / 5;
      const lateral = (noise(i * 3 + index * 13) - .5) * 1.02;
      const height = .20 + .24 * noise(i + index * 11) + .07 * Math.sin(i * 4 + time * 9);
      this.particle(this.drops,
        x + Math.cos(angle) * distance * u - Math.sin(angle) * lateral,
        height, z + Math.sin(angle) * distance * u + Math.cos(angle) * lateral,
        .24 + noise(i * 8 + index * 3) * .23, .32 - height);
    }
  }

  unfurl(x: number, z: number, progress: number) {
    for (let i = 0; i < 6; i++) {
      const angle = i * 2.39996 + progress * 2.05;
      const spread = .45 + progress * (1 + noise(i + 9));
      this.particle(this.paper, x + Math.cos(angle) * spread,
        .65 + Math.sin(Math.PI * progress) * (1 + noise(i + 3) * .6),
        z + Math.sin(angle) * spread, (.45 + noise(i + 12) * .45) * Math.sin(Math.PI * progress),
        angle + progress);
    }
  }

  impact(x: number, z: number, age: number, scale: number, reduced: boolean, cuts?: readonly CutSegment[]) {
    const parchment = !cuts;
    const progress = clamp(age / .64, 0, 1);
    const bloom = Math.min(1, .37 + age * 9);
    this.ground.visible = progress < 1;
    this.ground.position.set(x, .052, z);
    this.ground.scale.setScalar(scale * bloom);
    this.ground.rotation.z = parchment ? .4 : 0;
    this.ground.material.opacity = (reduced ? .62 : .93) * (1 - progress ** 1.65);
    if (age < .24 && !parchment) {
      const crestAge = age / .24;
      this.crest.visible = true;
      this.crest.position.set(x, .38 + crestAge * 1.18, z);
      this.crest.scale.set(scale * (.31 + crestAge * .29), scale * (.22 + crestAge * .31), 1);
      this.crest.material.rotation = .12;
      this.crest.material.opacity = (reduced ? .28 : .62) * (1 - crestAge ** 1.6);
    }
    for (let i = 0; i < (reduced ? 8 : 30); i++) {
      const angle = i * 2.39996;
      const throwDistance = scale * (.22 + noise(i + 25) * .49) * (1 - (1 - progress) ** 2);
      const height = Math.max(.036, Math.sin(Math.PI * progress ** .68) * (.42 + noise(i + 4) * (parchment && !reduced ? 4.1 : 1.65)));
      const width = (.31 + noise(i + 14) * .56) * (1 - progress * .8);
      const cut = cuts?.[i % cuts.length];
      if (cut && cut.distance < .03) continue;
      const along = noise(i + 27);
      const fromX = cut ? cut.origin.x + cut.direction.x * cut.distance * along : x;
      const fromZ = cut ? cut.origin.z + cut.direction.z * cut.distance * along : z;
      this.particle(parchment && i % 3 === 0 ? this.paper : this.drops,
        fromX + Math.cos(angle) * throwDistance, height, fromZ + Math.sin(angle) * throwDistance,
        width, angle + progress * (parchment ? 3.8 : -.9));
    }
  }

  private particle(mesh: T.InstancedMesh, x: number, y: number, z: number, width: number, roll: number) {
    if (mesh.count >= size || width <= 0) return;
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.set(-.65, 0, roll);
    this.dummy.scale.set(width, mesh === this.paper ? width * .59 : width * 1.31, 1);
    this.dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count++, this.dummy.matrix);
  }

  commit() {
    if (this.drops.count) this.drops.instanceMatrix.needsUpdate = true;
    if (this.paper.count) this.paper.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const mesh of [this.ground, this.drops, this.paper]) {
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
      mesh.removeFromParent();
    }
    this.crest.material.dispose();
    this.crest.removeFromParent();
    this.drops.dispose();
    this.paper.dispose();
  }
}

// A worn printer's mark, built once. Each petal is a split pen nib.
export function imprintArt() {
  const ctx = canvas(384, 384);
  ctx.translate(192, 192);
  const red = "#792f26";
  ctx.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const radius = [173, 164, 125][i];
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.lineWidth = [5, 10, 4][i];
    ctx.strokeStyle = red;
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.fillStyle = red;
    ctx.beginPath();
    ctx.moveTo(0, -156);
    ctx.lineTo(7, -143);
    ctx.lineTo(0, -131);
    ctx.lineTo(-7, -143);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 143, .09, .43);
    ctx.lineWidth = 3;
    ctx.stroke();
    if (i % 2) continue;
    ctx.beginPath();
    ctx.moveTo(0, -118);
    ctx.bezierCurveTo(13, -88, 70, -78, 0, -37);
    ctx.bezierCurveTo(-70, -78, -13, -88, 0, -118);
    ctx.fill();
    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.moveTo(0, -115);
    ctx.lineTo(0, -74);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -74, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 4200; i++) {
    ctx.fillRect(noise(i) * 380 - 190, noise(i + 8723) * 380 - 190, noise(i + 55) * 5, 2);
  }
  return texture(ctx);
}
