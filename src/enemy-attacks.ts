import { techniques } from "./boss-config";
import { clamp, dist } from "./config";
import {
  Kind,
  attackClips,
  enemyTuning,
  dashTravel,
  puddleRadius,
  segmentDistanceSq,
} from "./enemy-clips";
import { shoot } from "./combat";
import { narrativeDuring, enemyTravelTime } from "./narrative-pause";
import type { Game } from "./model";
import type { Enemy } from "./types";

export function canBeginAttack(e: Enemy, distance: number) {
  if (e.timer > 1e-8) return false;
  switch (e.kind) {
    case Kind.borron:
      return distance <= enemyTuning.borron.trigger;
    case Kind.tachon:
      return distance <= enemyTuning.tachon.trigger;
    case Kind.errata:
      return distance <= enemyTuning.errata.trigger;
    case Kind.devorador:
      return distance <= enemyTuning.devorador.trigger;
    case Kind.recorte:
      return distance <= enemyTuning.recorte.trigger;
    default:
      return false;
  }
}

export function beginAttack(e: Enemy, p: { x: number; z: number }) {
  const distance = dist(e, p) || 1;
  const kind =
    e.kind === Kind.borron
      ? "borron"
      : e.kind === Kind.tachon
        ? "tachon"
        : e.kind === Kind.errata
          ? "errata"
          : e.kind === Kind.devorador
            ? "devorador"
            : "recorte";
  e.timer = enemyTuning[kind].cooldown;
  e.attack = {
    age: 0,
    fired: false,
    hit: false,
    x: e.x,
    z: e.z,
    dx: (p.x - e.x) / distance,
    dz: (p.z - e.z) / distance,
    targetX: p.x,
    targetZ: p.z,
  };
}

export function advanceAttack(
  g: Game,
  e: Enemy,
  dt: number,
  previousPlayer: { x: number; z: number },
) {
  const a = e.attack!;
  const clip = attackClips[e.kind]!;
  const old = a.age;
  a.age += dt;
  const p = g.player;
  if (!a.fired && a.age + 1e-8 >= clip.event) {
    a.fired = true;
    if (e.kind === Kind.errata || e.kind === Kind.devorador) g.feedback.special("spit", g.time);
    switch (e.kind) {
      case Kind.borron:
        if (dist(e, p) <= enemyTuning.borron.range)
          g.takeDamage(e.page ? techniques[2].damage : enemyTuning.borron.damage,false,e);
        break;
      case Kind.recorte:
        if (dist(a, p) <= enemyTuning.recorte.radius)
          g.takeDamage(enemyTuning.recorte.damage,false,e);
        g.effect("paper-wave", a.x, a.z, enemyTuning.recorte.radius, 0.34);
        break;
      case Kind.errata: {
        const aim = g.relic.decoy ?? p;
        const angle = Math.atan2(aim.z - e.z, aim.x - e.x);
        const tuning = enemyTuning.errata;
        shoot(
          g,
          e.x,
          e.z,
          Math.cos(angle) * tuning.speed,
          Math.sin(angle) * tuning.speed,
          tuning.damage,
          true,
          0,
          undefined,
          "errata", .22, 0, e.id,
        );
        break;
      }
      case Kind.devorador:
        if (g.inkHazards.length < enemyTuning.devorador.cap) {
          g.inkHazards.push({
            ownerId:e.id,
            x: a.targetX,
            z: a.targetZ,
            fromX: e.x,
            fromZ: e.z,
            lands: g.time + enemyTuning.devorador.flight,
          });
        }
        break;
    }
  }

  if (e.kind === Kind.tachon) {
    const tuning = enemyTuning.tachon;
    const begin = Math.max(old, clip.event);
    const end = Math.min(a.age, clip.event + tuning.duration);
    if (end > begin) {
      const x0 = e.x,
        z0 = e.z;
      const moveTime = g.time - dt + (begin - old);
      const field = narrativeDuring(g.abilities.narrativeField, moveTime, end - begin);
      const travel = Math.min(
        dashTravel(a, g.scenario.obstacles),
        Math.hypot(e.x - a.x, e.z - a.z) +
          tuning.speed * g.relic.speed(g,e) * enemyTravelTime(field, e, a.dx * tuning.speed, a.dz * tuning.speed, end - begin, moveTime),
      );
      e.x = a.x + a.dx * travel;
      e.z = a.z + a.dz * travel;
      const startT = clamp((begin - old) / dt, 0, 1);
      const endT = clamp((end - old) / dt, 0, 1);
      const playerDx = p.x - previousPlayer.x;
      const playerDz = p.z - previousPlayer.z;
      const hit =
        segmentDistanceSq(
          x0 - previousPlayer.x - playerDx * startT,
          z0 - previousPlayer.z - playerDz * startT,
          e.x - previousPlayer.x - playerDx * endT,
          e.z - previousPlayer.z - playerDz * endT,
          0,
          0,
        ) <=
        (e.radius + tuning.hitPadding) ** 2;
      if (!a.hit && hit) {
        a.hit = true;
        if (g.takeDamage(tuning.damage,false,e)) {
          g.bleedSource=e.id;
          g.bleedTicks = tuning.bleedCount;
          g.bleedAt = g.time + tuning.bleedEvery;
        }
      }
    }
  }
  if (a.age + 1e-8 >= clip.duration) e.attack = undefined;
}

export function updateEnemyHazards(g: Game, dt: number) {
  const { puddleLife, damage, every } = enemyTuning.devorador;
  let inPuddle = false;
  let ownerId: number | undefined;
  for (let i = g.inkHazards.length - 1; i >= 0; i--) {
    const hazard = g.inkHazards[i];
    const age = g.time - hazard.lands;
    if (age + 1e-8 >= puddleLife) {
      g.inkHazards.splice(i, 1);
    } else if (age > 0 && dist(g.player, hazard) <= puddleRadius(age)) {
      inPuddle = true;
      ownerId=hazard.ownerId;
    }
  }
  g.puddleContact = inPuddle ? g.puddleContact + dt : 0;
  if (g.puddleContact + 1e-8 >= every) {
    g.puddleContact = Math.max(0, g.puddleContact - every);
    g.takeDamage(damage, true, g.enemies.find(e=>e.id===ownerId));
  }
  const bleed = enemyTuning.tachon;
  while (g.bleedTicks && g.time + 1e-8 >= g.bleedAt) {
    g.bleedTicks--;
    g.bleedAt += bleed.bleedEvery;
    g.takeDamage(bleed.bleedDamage, true, g.enemies.find(e=>e.id===g.bleedSource));
  }
}
