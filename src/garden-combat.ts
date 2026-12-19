import type { Game } from "./model";
import type { Enemy, EnemyAttack } from "./types";
import { C, clamp, dist } from "./config";
import { playerRadius } from "./character-config";
import { stackRayDistance, moveAroundStacks } from "./archive-layout";
import { garden, GardenKind as K, gardenEntry, gardenRules as rules, firstGardenKind } from "./garden-config";
import { segmentDistanceSq } from "./enemy-clips";
import { shoot } from "./combat";
import { enemyTravelTime, narrativeDuring } from "./narrative-pause";
type Point = { x: number; z: number };
type Trail = Point & { tx: number; tz: number; kind: number; owner: number; ends: number; inside: boolean };
export class GardenState {
  shells: (Point & { ends: number })[] = [];
  trails: Trail[] = [];
  thornReady = 0;
  slow = 1;
  add(g: Game, e: Enemy, a: EnemyAttack) {
    const duration = e.kind === K.runner ? rules.thornLife : rules.vineLife;
    if (this.trails.length >= rules.trailCap) this.trails.shift();
    this.trails.push({
      x: a.x,
      z: a.z,
      tx: e.x,
      tz: e.z,
      owner: e.id,
      kind: e.kind,
      ends: g.time + duration,
      inside: false,
    });
  }
  update(g: Game) {
    this.slow = 1;
    if (this.shells.length) this.shells = this.shells.filter((s) => s.ends > g.time);
    if (!this.trails.length) return;
    this.trails = this.trails.filter((t) => t.ends > g.time + 1e-8);
    for (const t of this.trails) {
      const p = g.player;
      const inside =
        segmentDistanceSq(t.x, t.z, t.tx, t.tz, p.x, p.z) <= (rules.trailWidth + playerRadius) ** 2;
      if (inside && t.kind === K.vine) this.slow = 1 - rules.slow;
      if (
        inside &&
        !t.inside &&
        t.kind === K.runner &&
        g.time + 1e-8 >= this.thornReady &&
        g.takeDamage(
          rules.thornDamage,
          false,
          g.enemies.find((e) => e.id === t.owner),
        )
      )
        this.thornReady = g.time + rules.thornInterval;
      t.inside = inside;
    }
  }
}

export function gardenWave(g: Game, roll: number) {
  for (const entry of garden) {
    if (g.time < entry.desde) break;
    roll -= rules.weights[entry.id];
    if (roll < 0)
      return entry.id + firstGardenKind === K.bud &&
        g.enemies.filter((e) => e.kind === K.bud).length >= rules.maxBuds
        ? K.blot
        : firstGardenKind + entry.id;
  }
  return K.blot;
}

function start(g: Game, e: Enemy, aim: Point, d: number) {
  if (e.kind === K.runner || e.kind === K.scarecrow) g.feedback.special("warning", g.time);
  const spec = gardenEntry(e.kind);
  const dx = d ? (aim.x - e.x) / d : e.facing,
    dz = d ? (aim.z - e.z) / d : 0;
  const wall = C.arena - 0.5;
  const length = Math.min(
    rules.reach[spec.id],
    e.kind === K.scarecrow ? d : Infinity,
    dx ? (Math.sign(dx) * wall - e.x) / dx : Infinity,
    dz ? (Math.sign(dz) * wall - e.z) / dz : Infinity,
    stackRayDistance(e.x, e.z, dx, dz, e.radius, g.scenario.obstacles),
  );
  e.attack = {
    x: e.x,
    z: e.z,
    dx,
    dz,
    age: 0,
    fired: false,
    hit: false,
    targetX: e.x + dx * length,
    targetZ: e.z + dz * length,
  };
  e.timer = spec.recarga;
  if (Math.abs(dx) > 0.05) e.facing = Math.sign(dx);
}

export function gardenAction(
  g: Game,
  e: Enemy,
  dt: number,
  previous: Point,
  aim: Point,
  hatch: (point: Point) => void,
) {
  const spec = gardenEntry(e.kind);
  const d = dist(e, aim);
  if (!e.attack) {
    if (e.kind === K.scarecrow && !e.phase) {
      if (d > rules.trigger[spec.id]) return true;
      e.phase = 1;
    }
    if (e.timer <= 1e-8 && d <= rules.trigger[spec.id]) start(g, e, aim, d);
    else return false;
  }
  const a = e.attack!;
  const before = a.age;
  a.age += dt;
  const end = spec.aviso + spec.activo;
  if (Math.abs(a.age - spec.aviso) < 1e-8) a.age = spec.aviso;
  if (Math.abs(a.age - end) < 1e-8) a.age = end;
  if (e.kind === K.bud) e.walk += dt;
  if (a.age < spec.aviso) return true;
  if (!a.fired) {
    a.fired = true;
    if (e.kind === K.bud) {
      e.spent = true;
      e.hp = 0;
      g.garden.shells.push({ x: e.x, z: e.z, ends: g.time + spec.fin - spec.aviso });
      for (let i = 0; i < 3; i++) {
        const angle = (i * Math.PI * 2) / 3;
        const site = { x: e.x, z: e.z };
        moveAroundStacks(
          site,
          Math.cos(angle) * 0.93,
          Math.sin(angle) * 0.93,
          rules.radius[0],
          C.arena - 0.5,
          false,
          g.scenario.obstacles,
        );
        hatch(site);
      }
    }
    if (e.kind === K.graft) {
      g.feedback.special("spit", g.time);
      for (const delta of rules.spread) {
        const angle = Math.atan2(a.dz, a.dx) + delta;
        const dx = Math.cos(angle),
          dz = Math.sin(angle);
        shoot(
          g,
          e.x + dx * 0.94,
          e.z + dz * 0.94,
          dx * rules.needleSpeed,
          dz * rules.needleSpeed,
          spec.danio,
          true,
          0,
          undefined,
          "thorn",
          0.14,
          0,
          e.id,
        );
      }
    }
  }
  if (e.kind === K.bud) return true;
  if (e.kind !== K.graft && before < end) {
    const from = Math.max(before, spec.aviso),
      to = Math.min(a.age, end);
    const oldX = e.x,
      oldZ = e.z;
    const speed = Math.hypot(a.targetX - a.x, a.targetZ - a.z) / spec.activo;
    const time = g.time - dt + from - before;
    const field = narrativeDuring(g.abilities.narrativeField, time, to - from);
    const travel =
      speed * g.relic.speed(g, e) * enemyTravelTime(field, e, a.dx * speed, a.dz * speed, to - from, time);
    const step = Math.min(travel, Math.hypot(a.targetX - e.x, a.targetZ - e.z));
    moveAroundStacks(e, a.dx * step, a.dz * step, e.radius, C.arena - 0.5, false, g.scenario.obstacles);
    const p = g.player,
      dx = p.x - previous.x,
      dz = p.z - previous.z;
    const t0 = clamp((from - before) / dt, 0, 1),
      t1 = clamp((to - before) / dt, 0, 1);
    if (
      !a.hit &&
      segmentDistanceSq(
        oldX - previous.x - dx * t0,
        oldZ - previous.z - dz * t0,
        e.x - previous.x - dx * t1,
        e.z - previous.z - dz * t1,
        0,
        0,
      ) <=
        (e.radius + rules.hitPadding) ** 2
    ) {
      a.hit = true;
      g.takeDamage(spec.danio, false, e);
    }
    if (to >= end && (e.kind === K.runner || e.kind === K.vine)) g.garden.add(g, e, a);
  }
  const recovery = e.kind === K.scarecrow ? rules.rest : 0.22;
  if (a.age >= end + recovery) e.attack = undefined;
  return true;
}
