import { C, W, AI, clamp, dist } from "./config";
import type { Game } from "./model";
import type { Enemy } from "./types";
import { shoot } from "./combat";
import { narrativeDuring, enemyTravelTime } from "./narrative-pause";
import { Kind, enemySpecs, enemyTuning } from "./enemy-clips";
import { advanceAttack, beginAttack, canBeginAttack } from "./enemy-attacks";
import { clearOfStacks, moveAroundStacks } from "./archive-layout";
export function spawnEnemy(g: Game, kind: number) {
  if (g.enemies.length >= C.enemyCap) return;
  const spec = enemySpecs[kind];
  let x = 0,
    z = 0;
  for (let attempt = 0; attempt < 32; attempt++) {
    const a = g.rng() * Math.PI * 2 + attempt * 2.399963;
    const r = AI.spawnBaseDistance + g.rng() * 5;
    x = clamp(g.player.x + Math.cos(a) * r, -22, 22);
    z = clamp(g.player.z + Math.sin(a) * r, -22, 22);
    if (
      Math.hypot(x - g.player.x, z - g.player.z) >= AI.spawnMinDistance &&
      clearOfStacks(x, z, spec.radius, g.scenario.obstacles)
    )
      break;
    if (attempt === 31) return;
  }
  const hp = spec.hp * (kind === Kind.boss ? 1 : 1 + g.time / AI.hpGrowthTime);
  const e = g.enemyPool.pop() ?? ({} as Enemy);
  Object.assign(e, {
    id: ++g.id,
    previousX: x,
    previousZ: z,
    x,
    z,
    hp,
    maxHp: hp,
    speed: spec.speed * (1 + g.time / AI.speedGrowthTime),
    radius: spec.radius,
    kind,
    timer: kind === Kind.boss ? 3 : 1 + g.rng() * 2,
    phase: 0,
    dx: 0,
    dz: 0,
    flash: 0,
    contact: 0,
    attack: undefined,
    ink: undefined,
    inkSlow: 0,
    slowImmune: undefined,
    ultimateKill: undefined,
    facing: g.player.x >= x ? 1 : -1,
    walk: g.rng() * 0.84,
  });
  g.enemies.push(e);
}
export function updateHordes(g: Game, dt: number) {
  if (!g.bossSpawned && g.time >= C.bossAt) {
    spawnEnemy(g, Kind.boss);
    if (g.enemies.some((e) => e.kind === Kind.boss)) {
      g.bossSpawned = true;
      g.bossEnteredAt = g.time;
    }
  }
  g.spawn -= dt;
  if (g.spawn <= 0) {
    const attraction =
      (0.65 + g.player.flame / 100) *
      (g.build.evolved.includes("orbit") ? W.orbit.hordeMultiplier : 1);
    g.spawn = Math.max(0.14, 1 / (1 + g.time / 90)) / attraction;
    let kind = 0;
    const r = g.rng();
    if (g.time > 30 && r < 0.23) kind = 1;
    if (g.time > 85 && r > 0.65) kind = 2;
    if (g.time > 145 && r > 0.88) kind = Kind.devorador;
    if (g.time > 105 && r > 0.5 && r < 0.6) kind = Kind.recorte;
    spawnEnemy(g, kind);
  }
}
export function updateEnemies(
  g: Game,
  dt: number,
  previousPlayer: { x: number; z: number } = g.player,
) {
  const p = g.player;
  const field = narrativeDuring(g.abilities.narrativeField, g.time - dt, dt);
  for (const e of g.enemies) {
    if (e.hp <= 0) continue;
    e.previousX = e.x;
    e.previousZ = e.z;
    e.timer -= dt;
    e.contact = Math.max(0, e.contact - dt);
    e.flash = Math.max(0, e.flash - dt);
    if (e.attack) {
      advanceAttack(g, e, dt, previousPlayer);
      continue;
    }
    const d = dist(e, p);
    if (canBeginAttack(e, d)) {
      const side = p.x - e.x;
      if (Math.abs(side) > 0.08) e.facing = Math.sign(side);
      beginAttack(e, p);
      continue;
    }
    let tx = p.x,
      tz = p.z,
      move = 1;
    if (e.kind === Kind.errata) {
      const keepAway = enemyTuning.errata.keepAway;
      move = d < keepAway - 1 ? -1 : d > keepAway + 1 ? 1 : 0;
    }
    if (e.kind === Kind.devorador) {
      let best = AI.eaterRange;
      let target = -1;
      for (let i = 0; i < g.pickups.length; i++) {
        const ember = g.pickups[i];
        if (ember.kind !== "ember") continue;
        const distance = dist(e, ember);
        if (distance < best) {
          best = distance;
          target = i;
          tx = ember.x;
          tz = ember.z;
        }
      }
      if (target >= 0 && best < e.radius + 0.25) {
        g.pickups.splice(target, 1);
        e.hp = Math.min(e.maxHp, e.hp + 15);
        g.effect("hit", e.x, e.z, 1, 0.3);
      }
    }
    if (e.kind === Kind.boss) {
      move = d > 5 ? 1 : 0;
      e.phase = e.timer < AI.bossWarning ? 1 : 0;
      if (e.timer <= 0) {
        e.phase = 0;
        e.timer = AI.bossCooldown;
        if (g.bossPattern % 2 === 0) {
          for (let i = 0; i < AI.bossRingCount; i++) {
            const a =
              (i / AI.bossRingCount) * Math.PI * 2 + g.bossPattern * 0.2;
            shoot(
              g,
              e.x,
              e.z,
              Math.cos(a) * AI.bossRingSpeed,
              Math.sin(a) * AI.bossRingSpeed,
              18,
              true,
            );
          }
        } else {
          const a = Math.atan2(p.z - e.z, p.x - e.x);
          for (let i = -2; i <= 2; i++)
            shoot(
              g,
              e.x,
              e.z,
              Math.cos(a + i * 0.17) * AI.bossFanSpeed,
              Math.sin(a + i * 0.17) * AI.bossFanSpeed,
              20,
              true,
            );
        }
        g.bossPattern++;
      }
    }
    const targetD = Math.hypot(tx - e.x, tz - e.z) || 1;
    const speed = e.speed * move;
    const dx = (tx - e.x) / targetD;
    const dz = (tz - e.z) / targetD;
    const step = speed * enemyTravelTime(field, e, dx * speed, dz * speed, dt, g.time - dt);
    moveAroundStacks(e, dx * step, dz * step, e.radius, C.arena - 0.5, true, g.scenario.obstacles);
    const facingX = e.kind === Kind.errata ? p.x - e.x : dx * move;
    if (Math.abs(facingX) > 0.08) e.facing = Math.sign(facingX);
    if (move || e.kind === Kind.errata) e.walk += dt;
    const bodyDamage = enemySpecs[e.kind].contact;
    if (bodyDamage && dist(e, p) < e.radius + 0.45) g.takeDamage(bodyDamage);
  }
}
