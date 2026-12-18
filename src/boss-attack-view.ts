import { paintTarget, paintInkArc, paintWarningDrops, warningInk, warningIvory } from "./attack-marks";
import { stageBounds } from "./archive-layout";
import { bindingSeam, closingPage } from "./binding-ink";
import { paintPuppet } from "./puppet-view";
import type { PuppetCast } from "./puppet-combat";
import { BossInk } from "./boss-ink";
import * as T from "three";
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
const unit = (n: number) => clamp(n, 0, 1);

// One pooled quad per visible layer. UVs belong to the quad, not the shared atlas.
type Quad = T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
export class BossAttackView {
  private readonly loader = new T.TextureLoader();
  private readonly textures = new Map<string, T.Texture>();
  private readonly quads: Quad[] = [];
  private used = 0;
  private readonly ground = archiveCanvas(1024, 1024);
  private readonly ink = archiveTexture(this.ground);
  private last?: BossCast | PuppetCast;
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
    for (const url of book ? [sheet, impact] : [flower, ivory, crimson, impact])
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
      const u = ((frame % columns) + (i % 2 === 1 ? 1 - inset : inset)) / columns;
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

  page(e: Enemy, camera: T.Camera, x: number, z: number) {
    if (!this.load(sheet).image) return false;
    // Hold the last airborne cell so the summon keeps its landing orientation.
    const landed = rules.land - techniques[2].hit - 1e-8;
    const q = this.fx("sheet", camera, { x, z }, landed, 2.16, 0.78);
    if (e.flash > 0 || e.attack) q.material.color.setHex(0xff9075);
    return true;
  }

  begin(c: BossCast | undefined, camera: T.Camera, low: boolean, puppet?: PuppetCast) {
    this.drops.begin(c, camera, low);
    for (let i = 0; i < this.used; i++) this.quads[i].visible = false;
    this.used = 0;
    if (puppet) {
      const tick = Math.floor(puppet.age * (low ? 24 : 60));
      if (this.last !== puppet || tick !== this.tick) {
        paintPuppet(this.ground, puppet, low);
        this.last = puppet;
        this.tick = tick;
        this.ink.needsUpdate = true;
      }
      const floor = this.quad(this.ink, camera, 0, .084, stageBounds.centerZ, C.arena * 2, 0, 1, 1);
      floor.rotation.set(-Math.PI / 2, 0, 0);
      floor.renderOrder = -.3;
      return;
    }
    if (!c) {
      this.last = undefined;
      return;
    }
    const { id, age: t, origin } = c;
    const hit = techniques[id].hit;
    const tick = id === 5 && t >= hit && t < rules.thornEnd
      ? 1
      : 2 + Math.floor(t * (low ? 10 : 20));
    const floorEnd = [
      hit + 0.62,
      hit + 0.65,
      rules.land,
      hit + rules.waveGap * (rules.petalWaves - 1),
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
  const ink = warningInk, ivory = warningIvory;
  function stroke(color: string, width: number) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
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
  if (id === 2 && t < rules.land) for (const p of c.points) paintTarget(ctx, p, 0.85, t / rules.land);
  if (id === 3) {
    // The waltz fires outward, leaving safe wedges between the petals.
    const wave = t < hit ? 0 : 1 + Math.floor((t - hit) / rules.waveGap);
    const start = wave ? hit + (wave - 1) * rules.waveGap : 0;
    const charge = unit((t - start) / (wave ? rules.waveGap : hit));
    ctx.save();
    ctx.translate(o.x, o.z);
    ctx.rotate(c.angle + wave * rules.petalTurn);
    for (let i = 0; i < rules.petals; i++) {
      ctx.beginPath();
      ctx.moveTo(1, 0);
      ctx.quadraticCurveTo(2.7, -.63, 3.9, 0);
      ctx.quadraticCurveTo(2.7, .63, 1, 0);
      ctx.fillStyle = "#25202a80";
      ctx.fill();
      stroke(ink, .11);
      stroke(ivory, .045);
      ctx.beginPath();
      ctx.moveTo(1, 0);
      ctx.lineTo(1 + 2.9 * charge, 0);
      stroke(ivory, .095);
      for (let j = 0; j < 3; j++) {
        const x = 1.4+j*.88;
        const spread = .29*Math.sin((x-1)*Math.PI/2.9);
        paintWarningDrops(ctx,x,spread,Math.PI/2,.63,charge,j+i*3);
        paintWarningDrops(ctx,x,-spread,-Math.PI/2,.63,charge,j+i*3+5);
      }
      ctx.rotate(Math.PI * 2 / rules.petals);
    }
    ctx.restore();
  }
  if (id === 4)
    c.points.forEach((p, i) => {
      const age = t - hit - i * rules.stepGap - rules.jump;
      if (age < rules.bloom) paintTarget(ctx, p, rules.flowerRadius, age / rules.bloom);
    });
  if (id === 5 && t < rules.thornEnd + 0.3) {
    ctx.globalAlpha = unit((rules.thornEnd + 0.3 - t) / 0.3);
    for (const { angle, radius } of c.arcs) {
      paintInkArc(ctx,o,radius,angle,rules.arcSpan,2*rules.thornRadius,t/hit);
      if (t >= hit) {
        ctx.beginPath();
        ctx.arc(o.x,o.z,radius,angle,angle+rules.arcSpan);
        stroke(ink,.46);
        stroke("#dad3c3",.08);
      }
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
        ctx.fillStyle = ink;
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
