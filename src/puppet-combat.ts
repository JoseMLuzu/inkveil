import clips from "./assets/puppet-attacks.json";
import { stageBounds } from "./archive-layout";
import { bossRules } from "./boss-config";
import { collapse } from "./boss-motion";
import { C, clamp, dist } from "./config";
import { segmentDistanceSq } from "./enemy-clips";
import type { Game } from "./model";
import type { Point } from "./player-abilities";
import type { Enemy } from "./types";

// Initial tuning in world units. Both warnings and collision use these dimensions.
export const stageRules = {
  damage: [22, 18, 17, 19, 18, 20],
  recovery: [1.45, 1.05],
  breakAt: 0.29,
  landing: 0.76,
  stepLength: 1.02,
  chaseSpeed: 2.65,
  // Pursuit resumes during the ink fade; the remaining effects stay where cast.
  resume: [1.98, 1.62, 1.04],
  reach: [5.8, 4.6],
  thickness: [2.5, 1.9],
  sweep: [0.21, 0.25],
  span: [2.56, 2.9],
  laneOffset: 3.4,
  laneWidth: 3,
  facadeWidth: 8,
  crossing: 1.72,
  maskRadius: 2.25,
  stepRadius: 1.65,
  stride: 10,
  stepStart: 0.76,
  launch: 0.69,
  rollingRadius: 0.96,
  shatterRadius: 2.4,
};
const r = stageRules;
const wall = C.arena - 1;
const depth = stageBounds.halfDepth;
export const unit = (v: number) => clamp(v, 0, 1);
export const between = (a: Point, b: Point, t: number) => ({
  x: a.x + (b.x - a.x) * t,
  z: a.z + (b.z - a.z) * t,
});

export function puppetCast(index: number, e: Point, p: Point) {
  const clip = clips[index];
  const origin = { x: e.x, z: e.z };
  const angle = Math.atan2(p.z - e.z, p.x - e.x);
  const dx = Math.cos(angle),
    dz = Math.sin(angle);
  const length = Math.min(
    Math.abs(dx) < 1e-8 ? Infinity : (Math.sign(dx) * wall - e.x) / dx,
    Math.abs(dz) < 1e-8 ? Infinity : (Math.sign(dz) * depth - e.z) / dz,
  );
  const along = (n: number) => ({ x: e.x + dx * n, z: e.z + dz * n });
  const laneCenter = clamp(p.z, -depth + 5, depth - 5);
  const lanes = [laneCenter - r.laneOffset, laneCenter + r.laneOffset];
  const masks = [-1, 1, 0].map((i) => ({
    x: clamp(p.x - i * dz * 4, -wall, wall),
    z: clamp(p.z + i * dx * 4, -depth, depth),
  }));
  const steps = [0.43, 0.68, 1].map((q) => along(Math.min(length, r.stride, dist(e, p) + 2) * q));
  const phase = clip.fase - 1;
  const radius = clamp(dist(e, p), 2.1, r.reach[phase]);
  return {
    index,
    clip,
    age: 0,
    origin,
    angle,
    phase,
    radius,
    lanes,
    masks,
    steps,
    end: along(length),
    struck: new Set<number>(),
  };
}
export type PuppetCast = ReturnType<typeof puppetCast>;

export function facadeX(i: number, elapsed: number) {
  return (i ? -1 : 1) * (2 * unit(elapsed / r.crossing) - 1) * (wall + r.facadeWidth / 2);
}

export function sweepPoint(c: PuppetCast, t: number) {
  const a = c.angle + (t - 0.5) * r.span[c.phase];
  return { x: c.origin.x + Math.cos(a) * c.radius, z: c.origin.z + Math.sin(a) * c.radius };
}

export function advancePuppet(g: Game, e: Enemy, c: PuppetCast, dt: number) {
  const prev = c.age;
  c.age += dt;
  const t = c.age,
    p = g.player,
    times = c.clip.impactosSegundos,
    hit = times[0];
  const crosses = (at: number) => prev < at - 1e-8 && t >= at - 1e-8;
  const hurt = (i = 0) => {
    if (c.struck.has(i)) return;
    c.struck.add(i);
    g.takeDamage(r.damage[c.index], false, e);
  };
  for (const [i, at] of times.entries())
    if (crosses(at)) {
      const q =
        c.clip.id === "mascaras"
          ? c.masks[i]
          : c.clip.id === "zancada"
            ? c.steps[i]
            : c.clip.id === "rodante"
              ? c.end
              : c.origin;
      const sound = c.clip.id === "mascaras" || c.clip.id === "rodante" ? "porcelain"
        : c.clip.id === "barrido" ? "scrape"
        : c.clip.id === "zancada" ? "wood-step"
        : c.clip.id === "decorado" ? "binding-pull" : "binding-slam";
      g.feedback.special(sound, g.time);
      g.feedback.impact(q.x, q.z, g.time, i === times.length - 1 ? 0.65 : 0.36);
    }
  switch (c.clip.id) {
    case "mano":
    case "barrido": {
      const duration = r.sweep[c.phase];
      if (t < hit || prev > hit + duration) break;
      const first = unit((prev - hit) / duration),
        last = unit((t - hit) / duration);
      const count = Math.max(1, Math.ceil((last - first) * 18));
      let a = sweepPoint(c, first);
      for (let i = 1; i <= count; i++) {
        const b = sweepPoint(c, first + ((last - first) * i) / count);
        if (segmentDistanceSq(a.x, a.z, b.x, b.z, p.x, p.z) <= (r.thickness[c.phase] / 2) ** 2) hurt();
        a = b;
      }
      break;
    }
    case "decorado":
      c.lanes.forEach((z, i) => {
        if (t < times[i] || prev > times[i] + r.crossing || Math.abs(p.z - z) > r.laneWidth / 2) return;
        const a = facadeX(i, prev - times[i]),
          b = facadeX(i, t - times[i]);
        if (Math.abs(p.x - clamp(p.x, Math.min(a, b), Math.max(a, b))) <= r.facadeWidth / 2) hurt(i);
      });
      break;
    case "mascaras":
      c.masks.forEach((q, i) => {
        if (crosses(times[i]) && dist(q, p) <= r.maskRadius) hurt(i);
      });
      break;
    case "zancada":
      c.steps.forEach((q, i) => {
        const start = i ? times[i - 1] : r.stepStart;
        if (t < start || prev > times[i]) return;
        const f = unit((t - start) / (times[i] - start));
        const pos = between(c.steps[i - 1] ?? c.origin, q, f * f * (3 - 2 * f));
        e.x = pos.x;
        e.z = pos.z;
        if (crosses(times[i]) && dist(q, p) <= r.stepRadius) hurt(i);
      });
      break;
    case "rodante": {
      if (crosses(r.launch)) g.feedback.special("roll", g.time);
      if (t < r.launch || prev > hit) break;
      const sample = (at: number) => between(c.origin, c.end, unit((at - r.launch) / (hit - r.launch)));
      const a = sample(prev),
        b = sample(t);
      if (
        segmentDistanceSq(a.x, a.z, b.x, b.z, p.x, p.z) <= r.rollingRadius ** 2 ||
        (crosses(hit) && dist(c.end, p) <= r.shatterRadius)
      )
        hurt();
      break;
    }
  }
}

export class PuppetCombat {
  cast?: PuppetCast;
  falling = 0;
  loose = false;
  private next = 0;
  // Feet follow distance travelled, including movement slows, never render frames.
  distance = 0;
  dx = 0;
  dz = 0;
  lastStep = -Infinity;
  stepX = 0;
  stepZ = 0;
  landingAt = -Infinity;
  look = 0;

  get pursuing() {
    return !!this.cast && this.cast.phase === 1 && this.cast.age >= r.resume[this.cast.index - 3];
  }

  travel(g: Game, e: Enemy) {
    const dx = e.x - (e.previousX ?? e.x);
    const dz = e.z - (e.previousZ ?? e.z);
    const d = Math.hypot(dx, dz);
    if (d < 1e-6) return;
    const before = Math.floor(this.distance / r.stepLength);
    this.distance += d;
    const blend = 1 - Math.exp(-d * 4);
    this.dx += (dx / d - this.dx) * blend;
    this.dz += (dz / d - this.dz) * blend;
    if (this.loose && Math.floor(this.distance / r.stepLength) !== before) {
      this.lastStep = g.time;
      this.stepX = e.x + (before % 2 ? -1 : 0.62) + this.dx * r.stepLength * 0.5;
      this.stepZ = e.z + this.dz * r.stepLength * 0.5;
      g.feedback.special("wood-step", g.time);
    }
  }

  update(g: Game, e: Enemy, dt: number) {
    const aim =
      this.cast && !this.pursuing ? Math.cos(this.cast.angle) : clamp((g.player.x - e.x) / 2, -1, 1);
    this.look += (aim - this.look) * (1 - Math.exp(-dt * 7));
    if (!this.loose && e.hp <= e.maxHp * bossRules.secondPhase) {
      this.loose = true;
      this.cast = undefined;
      this.falling = collapse.duracionSegundos;
      this.next = 0;
      e.timer = this.falling + 0.6;
      this.dx = this.dz = this.distance = 0;
      g.feedback.special("binding-pull", g.time);
    }
    if (this.falling > 0) {
      const age = collapse.duracionSegundos - this.falling;
      for (const at of [r.breakAt, r.breakAt + 0.12]) {
        if (age < at && age + dt >= at) g.feedback.special("string-snap", g.time);
      }
      if (age < r.landing && age + dt >= r.landing) {
        this.landingAt = g.time;
        g.feedback.special("stage-crash", g.time);
        g.feedback.impact(e.x, e.z, g.time, 1.28);
      }
      this.falling = Math.max(0, this.falling - dt);
      return true;
    }
    if (!this.cast) {
      if (e.timer > 0) return false;
      this.cast = puppetCast((this.loose ? 3 : 0) + this.next, e, g.player);
      this.next = (this.next + 1) % 3;
      e.facing = g.player.x < e.x ? -1 : 1;
    }
    const moving = this.pursuing;
    advancePuppet(g, e, this.cast, dt);
    if (!moving && this.pursuing) this.dx = this.dz = this.distance = 0;
    if (this.cast.age >= this.cast.clip.duracionSegundos) {
      e.timer = r.recovery[this.cast.phase];
      this.cast = undefined;
      g.bossPattern++;
      return !this.loose;
    }
    return !this.pursuing;
  }
}
