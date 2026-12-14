import { bindingSeam, closingPage } from "./binding-ink";
import { BossInk } from "./boss-ink";
import { bossGesture } from "./boss-gesture";
import * as T from "three";
import archive from "/assets/enemies/bosses/attacks/archivo.png?url";
import garden from "/assets/enemies/bosses/attacks/jardin.png?url";
import sheet from "/assets/enemies/bosses/attacks/ink-v2/hoja.png?url";
import flower from "/assets/enemies/bosses/attacks/ink-v2/flor.png?url";
import ivory from "/assets/enemies/bosses/attacks/ink-v2/petalo_marfil.png?url";
import crimson from "/assets/enemies/bosses/attacks/ink-v2/petalo_rojo.png?url";
import impact from "/assets/enemies/bosses/attacks/ink-v2/impacto.png?url";
import manifest from "./assets/boss-fx.json";
import { archiveCanvas, archiveTexture } from "./archive-paper";
import { bossRules as rules, techniques } from "./boss-config";
import type { BossCast } from "./boss-attacks";
import { C, clamp, dist } from "./config";
import type { Game } from "./model";
import type { Point } from "./player-abilities";
import type { Enemy, Shot } from "./types";
import { renderX, renderZ } from "./render-motion";

const urls = { sheet, flower, ivory, crimson, impact };
const clip = (file: string) => manifest.find((m) => m.file === "efectos/" + file + ".png")!;
const clips = {
  sheet: clip("hoja"),
  flower: clip("flor"),
  ivory: clip("petalo_marfil"),
  crimson: clip("petalo_rojo"),
  impact: clip("impacto"),
};
const pivots = [
  [188, 185, 179, 184],
  [184, 182, 183, 184],
  [183, 183, 182, 184],
  [202, 184, 173, 180],
  [191, 182, 181, 177],
  [174, 136, 143, 132],
];
const feet = [351, 333, 337, 353, 350, 353];
const unit = (n: number) => clamp(n, 0, 1);

function pose(id: number, t: number) {
  switch (id) {
    case 0:
      return t < 0.32 ? 0 : t < 1 ? 1 : t < 1.43 ? 2 : t < 1.88 ? 3 : 0;
    case 1:
      return t < 0.48 ? 0 : t < 1.5 ? 1 : t < 1.9 ? 2 : 3;
    case 2:
      return t < 0.31 ? 0 : t < 0.8 ? 1 : t < 1.16 ? 2 : 3;
    case 3:
      return t < 0.4 ? 3 : t < 0.8 || t >= 2.6 ? 0 : Math.floor((t - 0.8) / 0.15) % 4;
    case 4:
      return t < 0.6 ? 0 : t >= 2.68 ? 3 : (t - 0.6) % rules.stepGap < rules.jump ? 1 : 2;
    default:
      return t < 0.37 ? 0 : t < 0.84 ? 1 : t < 1.3 ? 2 : t < 1.9 ? 3 : 0;
  }
}

// One pooled quad per visible layer. UVs belong to the quad, not the shared atlas.
type Quad = T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
export class BossAttackView {
  private readonly loader = new T.TextureLoader();
  private readonly textures = new Map<string, T.Texture>();
  private readonly quads: Quad[] = [];
  private used = 0;
  private readonly ground = archiveCanvas(1024, 1024);
  private readonly ink = archiveTexture(this.ground);
  private last?: BossCast;
  private tick = -1;

  readonly drops: BossInk;

  constructor(private scene: T.Scene) {
    this.drops = new BossInk(scene);
    this.ink.generateMipmaps = false;
    this.ink.minFilter = T.LinearFilter;
  }

  private load(url: string) {
    let tex = this.textures.get(url);
    if (!tex) {
      tex = this.loader.load(url);
      tex.colorSpace = T.SRGBColorSpace;
      tex.generateMipmaps = false;
      tex.minFilter = T.LinearFilter;
      this.textures.set(url, tex);
    }
    return tex;
  }

  prepare(book: boolean) {
    for (const url of book ? [archive, sheet, impact] : [garden, flower, ivory, crimson, impact])
      this.load(url);
  }

  private quad(
    tex: T.Texture,
    camera: T.Camera,
    x: number,
    y: number,
    z: number,
    size: number,
    frame: number,
    columns: number,
    rows: number,
    flip = false,
  ) {
    let q = this.quads[this.used++];
    if (!q) {
      q = new T.Mesh(
        new T.PlaneGeometry(),
        new T.MeshBasicMaterial({
          transparent: true,
          depthWrite: false,
          alphaTest: 0.045,
          fog: false,
          toneMapped: false,
        }),
      );
      this.scene.add(q);
      this.quads.push(q);
    }
    q.visible = true;
    q.material.map = tex;
    q.material.color.setHex(0xffffff);
    q.renderOrder = 0;
    q.quaternion.copy(camera.quaternion);
    q.position.set(x, y, z);
    q.scale.set(size, size, 1);
    const uv = q.geometry.attributes.uv;
    const inset = columns === 1 ? 0 : 0.5 / (columns === 4 ? 362 : 128);
    for (let i = 0; i < 4; i++) {
      const u = ((frame % columns) + ((i % 2 === 1) !== flip ? 1 - inset : inset)) / columns;
      const v = 1 - (Math.floor(frame / columns) + (i < 2 ? inset : 1 - inset)) / rows;
      uv.setXY(i, u, v);
    }
    uv.needsUpdate = true;
    return q;
  }

  private fx(key: keyof typeof urls, camera: T.Camera, p: Point, age: number, size: number, y: number) {
    const clip = clips[key];
    const index = Math.floor(Math.max(0, age) * clip.fps);
    const frame = clip.loop ? index % clip.count : Math.min(index, clip.count - 1);
    return this.quad(
      this.load(urls[key]),
      camera,
      p.x,
      y,
      p.z,
      size,
      frame,
      clip.columns,
      Math.ceil(clip.count / clip.columns),
    );
  }

  projectile(s: Shot, camera: T.Camera, blend: number) {
    if (s.style !== "blot" && s.style !== "ivory" && s.style !== "crimson") return false;
    const x = renderX(s, blend),
      z = renderZ(s, blend);
    const m = camera.matrixWorld.elements;
    const right = m[0] * s.vx + m[2] * s.vz;
    const up = m[4] * s.vx + m[6] * s.vz;
    const angle = Math.atan2(up, right);
    const age = s.age ?? 0;
    this.drops.trail(x, 0.42, z, angle, age, s.style === "blot");
    if (s.style === "blot") return true;
    if (!this.load(urls[s.style]).image) return false;
    const q = this.fx(s.style, camera, { x, z }, age, 1.72, 0.42);
    q.rotateZ(angle - Math.PI / 2);
    q.renderOrder = 0.2;
    return true;
  }

  body(e: Enemy, camera: T.Camera, x: number, z: number, c: BossCast | undefined, low: boolean) {
    if (e.page && this.load(sheet).image) {
      // Hold the last airborne cell so the summon keeps its landing orientation.
      const landed = rules.land - techniques[2].hit - 1e-8;
      const q = this.fx("sheet", camera, { x, z }, landed, 2.16, 0.78);
      if (e.flash > 0 || e.attack) q.material.color.setHex(0xff9075);
      return true;
    }
    if (!c || c.age >= rules.resumeWalk[c.id]) return false;
    const { id, age, facing } = c;
    const tex = this.load(id < 3 ? archive : garden);
    if (!tex.image) return false;
    const col = pose(id, age),
      size = id < 3 ? 6.25 : 5.22;
    const flip = facing < 0;
    const q = this.quad(tex, camera, x, 0, z, size, (id % 3) * 4 + col, 4, 3, flip);
    // Rotate and compress around the painted soles, keeping the contact point fixed.
    const gesture = low ? undefined : bossGesture(id, age, facing);
    const stretch = gesture?.stretch ?? 0;
    q.scale.set(size * (1 - 0.56 * stretch), size * (1 + stretch), 1);
    q.translateY(gesture?.lift ?? 0);
    q.rotateZ(gesture?.lean ?? 0);
    q.translateX((0.5 - pivots[id][col] / 362) * q.scale.x * (flip ? -1 : 1));
    q.translateY((feet[id] / 362 - 0.5) * q.scale.y);
    if (!low && e.flash > 0) q.material.color.setHex(0xffbfa7);
    return true;
  }

  begin(c: BossCast | undefined, camera: T.Camera, low: boolean) {
    this.drops.begin(c, camera, low);
    for (let i = 0; i < this.used; i++) this.quads[i].visible = false;
    this.used = 0;
    if (!c) {
      this.last = undefined;
      return;
    }
    const { id, age: t, origin } = c;
    const hit = techniques[id].hit;
    const tick =
      id === 0
        ? Math.floor(Math.max(0, t - hit) * 16) + Number(t >= hit)
        : id === 5 && t < rules.thornEnd
          ? Number(t >= hit)
          : 2 + Math.floor(t * (low ? 10 : 20));
    const floorEnd = [
      hit + 0.62,
      hit + 0.65,
      rules.land,
      hit,
      hit + rules.stepGap * 2 + rules.jump + rules.bloom,
      rules.thornEnd + 0.3,
    ][id];
    if (t < floorEnd) {
      if (this.last !== c || tick !== this.tick) {
        this.last = c;
        this.tick = tick;
        paintWarnings(this.ground, c);
        this.ink.needsUpdate = true;
      }
      const floor = this.quad(this.ink, camera, 0, 0.084, 0, C.arena * 2, 0, 1, 1);
      floor.rotation.set(-Math.PI / 2, 0, 0);
      floor.renderOrder = -0.3;
    }
    const splash = (point: Point, age: number, size: number) => {
      if (age >= 0 && age < clips.impact.duration)
        this.fx("impact", camera, point, age, low ? size * 0.7 : size, 0.55);
    };
    if (id === 0) splash(origin, t - hit, 4);
    if (id === 1)
      for (const side of [-1, 1])
        splash({ x: c.safeX + side * rules.safeHalfWidth, z: origin.z }, t - hit, 4);
    c.points.forEach((p, i) => {
      if (id === 2) {
        const u = unit((t - hit) / (rules.land - hit));
        if (t >= hit && u < 1) {
          const dx = p.x - origin.x,
            dz = p.z - origin.z;
          const x = origin.x + dx * u,
            z = origin.z + dz * u;
          const y = 0.78 + 3 * (1 - u) + (low ? 0 : 2 * Math.sin(u * Math.PI));
          const sheet = this.fx("sheet", camera, { x, z }, t - hit, 2.16, y);
          sheet.renderOrder = 0.2;
          const m = camera.matrixWorld.elements;
          const vertical = -3 + 2 * Math.PI * Math.cos(u * Math.PI);
          this.drops.trail(x, y, z, Math.atan2(m[5] * vertical + m[6] * dz, dx), t - hit, false);
        }
        this.drops.splash(p.x, p.z, t - rules.land, 1.95);
        splash(p, t - rules.land, 2.2);
      } else {
        const age = t - techniques[4].hit - i * rules.stepGap - rules.jump;
        if (age >= 0 && age < rules.bloom) {
          const bloom = this.fx("flower", camera, p, age, rules.flowerRadius * 2, 0.11);
          bloom.rotation.set(-Math.PI / 2, 0, 0);
        }
        this.drops.splash(p.x, p.z, age - rules.bloom, 2.45);
        splash(p, age - rules.bloom, 6);
      }
    });
  }

  dispose() {
    for (const q of this.quads) {
      q.removeFromParent();
      q.geometry.dispose();
      q.material.dispose();
    }
    for (const t of this.textures.values()) t.dispose();
    this.ink.dispose();
    this.drops.dispose();
  }
}

// Project the warnings onto the same XZ coordinates used for collision.
function paintWarnings(ctx: CanvasRenderingContext2D, c: BossCast) {
  const { id, age: t, origin: o } = c,
    hit = techniques[id].hit;
  const half = ctx.canvas.width / 2,
    scale = half / C.arena;
  ctx.clearRect(0, 0, half * 2, half * 2);
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, half, half);
  const ink = "#23151f",
    red = "#a51e36",
    ivory = "#ffedbc";
  function stroke(color: string, width: number) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function warning(p: Point, radius: number, progress: number) {
    ctx.beginPath();
    ctx.arc(p.x, p.z, radius, 0, Math.PI * 2);
    ctx.fillStyle = "#88152c30";
    ctx.fill();
    stroke(ink, 0.15);
    stroke(ivory, 0.065);
    ctx.beginPath();
    ctx.arc(p.x, p.z, radius, -Math.PI / 2, Math.PI * 2 * unit(progress) - Math.PI / 2);
    stroke(red, 0.16);
  }
  if (id === 0 && t < hit + 0.62) {
    ctx.translate(o.x, o.z);
    ctx.rotate(c.angle);
    bindingSeam(ctx, dist(o, c.end), t - hit);
  }
  if (id === 1 && t < hit + 0.65) {
    for (const side of [-1, 1]) {
      ctx.save();
      const x = c.safeX + side * rules.safeHalfWidth;
      ctx.translate(x, 0);
      ctx.scale(side, 1);
      closingPage(ctx, C.arena - side * x, t - hit);
      ctx.restore();
    }
  }
  if (id === 2 && t < rules.land) for (const p of c.points) warning(p, 0.85, t / rules.land);
  if (id === 3 && t < hit) warning(o, 1.5 + t, t / hit);
  if (id === 4)
    c.points.forEach((p, i) => {
      const age = t - hit - i * rules.stepGap - rules.jump;
      if (age < rules.bloom) warning(p, rules.flowerRadius, age / rules.bloom);
    });
  if (id === 5 && t < rules.thornEnd + 0.3) {
    ctx.globalAlpha = unit((rules.thornEnd + 0.3 - t) / 0.3);
    for (const { angle, radius } of c.arcs) {
      ctx.beginPath();
      ctx.arc(o.x, o.z, radius, angle, angle + rules.arcSpan);
      stroke("#96162c4f", 2 * rules.thornRadius);
      stroke(t < hit ? red : ink, t < hit ? 0.14 : 0.46);
      stroke(t < hit ? ivory : "#c45d59", 0.08);
      for (let i = 0; i < 30; i++) {
        const a = angle + (rules.arcSpan * i) / 30;
        ctx.save();
        ctx.translate(o.x + Math.cos(a) * radius, o.z + Math.sin(a) * radius);
        ctx.rotate(a);
        const h = (i % 2 ? 1 : -1) * (t < hit ? 0.2 : 0.52 + 0.14 * Math.cos(i * 5));
        ctx.beginPath();
        ctx.moveTo(0, -0.24);
        ctx.quadraticCurveTo(0.38 * h, -0.18, h, 0.25);
        ctx.quadraticCurveTo(h * 0.42, 0.07, 0, 0.21);
        ctx.fillStyle = i % 4 ? ink : red;
        ctx.fill();
        if (t >= hit) {
          ctx.fillStyle = ivory;
          ctx.beginPath();
          ctx.ellipse(0.1 * h, -0.06, 0.09, 0.045, 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }
  ctx.restore();
}
