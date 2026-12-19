import { moveAroundStacks, stackRayDistance } from "./archive-layout";
import { shoot } from "./combat";
import { AI, C, clamp, dist } from "./config";
import { segmentDistanceSq } from "./enemy-clips";
import type { Game } from "./model";
import type { Enemy } from "./types";
import type { Point } from "./player-abilities";

import { PuppetCombat } from "./puppet-combat";
import { bossRules as rules, techniques, volleyAngle, volleySize } from "./boss-config";

export type Arc = { radius: number; angle: number };
export type BossCast = {
  id: number;
  age: number;
  origin: Point;
  angle: number;
  end: Point;
  safeX: number;
  points: Point[];
  arcs: Arc[];
  nextThorn: number;
  facing: number;
};

function start(g: Game, e: Enemy, id: number): BossCast {
  const p = g.player,
    origin = { x: e.x, z: e.z };
  const angle = Math.atan2(p.z - e.z, p.x - e.x);
  const dx = Math.cos(angle),
    dz = Math.sin(angle);
  const obstacles = g.scenario.obstacles;
  const length = Math.min(rules.threadLength, stackRayDistance(e.x, e.z, dx, dz, 0, obstacles));
  const points: Point[] = [];
  if (id === 2) {
    const count = Math.min(4, rules.pageCap - g.enemies.filter((a) => a.page && a.hp > 0).length);
    for (let i = 0; i < 16 && points.length < count; i++) {
      const a = angle + 0.78 + i * 1.57 + Math.floor(i / 4) * 0.39;
      const point = { ...origin };
      moveAroundStacks(point, Math.cos(a) * 4.6, Math.sin(a) * 4.6, 0.55, C.arena - 1, false, obstacles);
      if (dist(origin, point) > 2 && points.every((other) => dist(point, other) > 1.3))
        points.push(point);
    }
  }
  if (id === 4) {
    let from = origin;
    for (const offset of [0.46, -0.62, 0.57]) {
      const heading = Math.atan2(p.z - from.z, p.x - from.x) + offset;
      const point = { ...from };
      const distance = clamp(dist(from, p), 3.4, 5.6);
      for (let i = 0; i < 24; i++)
        moveAroundStacks(
          point,
          (Math.cos(heading) * distance) / 24,
          (Math.sin(heading) * distance) / 24,
          e.radius,
          C.arena - 0.5,
          true,
          obstacles,
        );
      points.push(point);
      from = point;
    }
  }
  return {
    id,
    origin,
    angle,
    age: 0,
    nextThorn: 0,
    points,
    facing: dx < 0 ? -1 : 1,
    end: { x: e.x + dx * length, z: e.z + dz * length },
    safeX: clamp(e.x, Math.max(-18, p.x - 5), Math.min(18, p.x + 5)),
    arcs: [5.6, 8.2].map((radius, i) => ({ radius, angle: angle - Math.PI / 2 + i * Math.PI })),
  };
}

export function onThorns(cast: BossCast, p: Point) {
  const a = Math.atan2(p.z - cast.origin.z, p.x - cast.origin.x);
  return cast.arcs.some(
    (arc) =>
      Math.abs(dist(cast.origin, p) - arc.radius) <= rules.thornRadius &&
      (a - arc.angle + Math.PI * 4) % (Math.PI * 2) <= rules.arcSpan,
  );
}

export class BossAttacks {
  readonly puppet = new PuppetCombat();
  cast?: BossCast;
  private next = 0;
  private ready = techniques.map(() => 0);
  private interlude = false;
  private phaseTwo = false;

  update(g: Game, e: Enemy, dt: number, summon: (point: Point) => void) {
    if (g.scenarioId === "teatro_marionetas") return this.puppet.update(g,e,dt);
    if (!this.cast) {
      if (e.hp <= e.maxHp * rules.secondPhase && !this.phaseTwo) {
        this.phaseTwo = this.interlude = true;
      }
      if (this.interlude) {
        if (e.timer <= AI.bossWarning && !e.phase) {
          e.phase = 1;
          e.dx = Math.atan2(g.player.z - e.z, g.player.x - e.x);
        }
        if (e.timer <= 0) {
          g.feedback.special(g.scenarioId === "jardin_de_tinta" ? "petals" : "paper-land", g.time);
          const ring = g.bossPattern % 2 === 0;
          const count = volleySize(g.bossPattern);
          const speed = ring ? AI.bossRingSpeed : AI.bossFanSpeed;
          for (let i = 0; i < count; i++) {
            const a = volleyAngle(g.bossPattern, e.dx, i);
            shoot(g, e.x, e.z, Math.cos(a) * speed, Math.sin(a) * speed, ring ? 18 : 20, true, 0, undefined, "blot", .22, 0, e.id);
          }
          e.phase = 0;
          e.timer = AI.bossCooldown;
          g.bossPattern++;
          this.interlude = false;
          return true;
        }
        return false;
      }
      if (e.timer > 1e-8) return false;
      const id = this.next + (g.scenarioId === "jardin_de_tinta" ? 3 : 0);
      if (g.time < this.ready[id]) {
        e.timer = this.ready[id] - g.time;
        return false;
      }
      this.cast = start(g, e, id);
      this.ready[id] = g.time + techniques[id].cooldown;
      this.next = (this.next + 1) % 3;
      e.facing = this.cast.facing;
    }
    const c = this.cast,
      spec = techniques[c.id],
      p = g.player;
    const previous = c.age;
    c.age += dt;
    const crossed = (at: number) => previous < at - 1e-8 && c.age >= at - 1e-8;
    const hit = () => g.takeDamage(spec.damage, false, e);
    if (c.id < 3 && crossed(spec.hit - .42)) g.feedback.special("binding-pull", g.time);
    if (crossed(spec.hit)) {
      if (c.id < 2) {
        g.feedback.special("binding-slam", g.time);
        g.feedback.impact(e.x, e.z, g.time, c.id === 1 ? .86 : .63);
      } else if (c.id === 2) g.feedback.special("ink-seam", g.time);
      else if (c.id === 5) g.feedback.special("thorns", g.time);
    }
    if (
      c.id === 0 &&
      crossed(spec.hit) &&
      segmentDistanceSq(c.origin.x, c.origin.z, c.end.x, c.end.z, p.x, p.z) <= rules.threadRadius ** 2
    )
      hit();
    if (c.id === 1 && crossed(spec.hit) && Math.abs(p.x - c.safeX) > rules.safeHalfWidth) hit();
    if (c.id === 2 && crossed(rules.land) && c.points.length) {
      g.feedback.special("paper-land", g.time);
      g.feedback.impact(e.x, e.z, g.time, .42);
      c.points.forEach(summon);
    }
    if (c.id === 3) {
      for (let wave = 0; wave < rules.petalWaves; wave++) {
        if (!crossed(spec.hit + wave * rules.waveGap)) continue;
        g.feedback.special("petals", g.time);
        for (let i = 0; i < rules.petals; i++) {
          const a = c.angle + (i * Math.PI * 2) / rules.petals + wave * rules.petalTurn;
          const dx = Math.cos(a),
            dz = Math.sin(a);
          shoot(
            g,
            e.x + dx,
            e.z + dz,
            dx * rules.petalSpeed,
            dz * rules.petalSpeed,
            spec.damage,
            true,
            0,
            undefined,
            i % 2 ? "ivory" : "crimson", .22, 0, e.id,
          );
        }
      }
    }
    if (c.id === 4) {
      c.points.forEach((point, i) => {
        const begin = spec.hit + i * rules.stepGap;
        if (c.age >= begin && previous < begin + rules.jump) {
          const from = c.points[i - 1] ?? c.origin;
          const progress = clamp((c.age - begin) / rules.jump, 0, 1);
          e.x = from.x + (point.x - from.x) * progress;
          e.z = from.z + (point.z - from.z) * progress;
        }
        if (crossed(begin + rules.jump + rules.bloom)) {
          g.feedback.special("bloom", g.time);
          if (dist(point, p) <= rules.flowerRadius) hit();
        }
      });
    }
    if (
      c.id === 5 &&
      c.age + 1e-8 >= spec.hit &&
      c.age < rules.thornEnd - 1e-8 &&
      c.age + 1e-8 >= c.nextThorn &&
      onThorns(c, p) &&
      hit()
    )
      c.nextThorn = c.age + rules.thornGap;
    if (c.age + 1e-8 >= spec.duration) {
      this.cast = undefined;
      this.interlude = this.phaseTwo;
      e.timer = rules.recovery;
    }
    // The caster can walk again while the last petals, blooms or thorns persist.
    return !this.cast || c.age < rules.resumeWalk[c.id];
  }
}
