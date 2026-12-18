import { gardenRules } from "./garden-config";
import { Relic as R, rank, value } from "./relics";
import { tuning } from "./relic-combat";
import { criticalMultiplier } from "./passive-config";
import { inkStatus, inkWeapons } from "./ink-config";
import { PISTOL_SPEED } from "./pistol-pose";
import { bossRules } from "./boss-config";
import { enemyTuning, segmentDistanceSq } from "./enemy-clips";
import { C, W, P, clamp, dist } from "./config";
import { moveAroundStacks } from "./archive-layout";
import { weaponFeedback } from "./feedback";
import { weaponPower } from "./player";
import type { Game } from "./model";
import type { Enemy, Shot } from "./types";
export const nearest = (
  g: Game,
  x: number,
  z: number,
  range: number,
  excluded: number[] = [],
) => {
  let best: Enemy | undefined;
  let d = range;
  g.grid.query(x, z, range, (e) => {
    const n = Math.hypot(e.x - x, e.z - z);
    if (n < d && !excluded.includes(e.id)) {
      best = e;
      d = n;
    }
  });
  return best;
};
// A zero chance is still a primary hit. Periodic damage omits the chance,
// while copies carry this sentinel through the same projectile pools.
export const secondaryHit = -1;
export function hurt(
  g: Game,
  e: Enemy,
  damage: number,
  style: "hit" | "ink-hit" | "quiet" = "hit",
  playerWeapon = true,
  criticalChance?: number,
  ultimate = false,
) {
  if (e.hp <= 0 || damage <= 0) return 0;
  const multiplier =
    playerWeapon && (e.ink?.condemnedUntil ?? 0) > g.time
      ? inkStatus.condemn.multiplier
      : 1;
  const direct = playerWeapon && !ultimate && criticalChance !== undefined && criticalChance >= 0;
  const chance = direct && !criticalChance && (rank(g.build,R.Quill)||rank(g.build,R.Pact)) ? tuning.critical : criticalChance ?? 0;
  const critical = chance > 0 && g.rng() < chance;
  if (e.hp < e.maxHp*tuning.weakened) damage *= 1 + value(g.build,R.Eye)/100;
  const dealt = Math.min(e.hp, damage * multiplier * (critical ? criticalMultiplier : 1));
  e.hp -= dealt;
  if (direct) g.relic.direct(g,e,dealt,critical);
  if (rank(g.build,R.Price)) g.relic.execute(g,e);
  if (e.hp <= 0 && ultimate) e.ultimateKill = true;
  if (style !== "quiet") {
    const heavy = playerWeapon && damage >= weaponFeedback.heavyDamage;
    e.flash = heavy ? 0.22 : 0.16;
    g.feedback.emit(style, e.x, e.z, g.time, dealt);
    if (heavy) {
      const span = weaponFeedback.damageForFullImpact - weaponFeedback.heavyDamage;
      const strength = 0.28 + 0.48 * clamp((damage - weaponFeedback.heavyDamage) / span, 0, 1);
      g.feedback.impact(e.x, e.z, g.time, strength);
    }
  }
  return dealt;
}
export function shoot(
  g: Game,
  x: number,
  z: number,
  dx: number,
  dz: number,
  damage: number,
  hostile = false,
  bounces = 0,
  ink?: Shot["ink"],
  style?: Shot["style"],
  width = 0.22,
  criticalChance = 0,
  ownerId?: number,
) {
  if (g.shots.length >= C.shotCap) return false;
  const s = g.shotPool.pop() ?? {
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    damage: 0,
    life: 0,
    hostile: false,
    hits: [],
    bounces: 0,
  };
  s.previousX = s.x = x;
  s.previousZ = s.z = z;
  s.vx = dx;
  s.vz = dz;
  s.life =
    style === "thorn" ? gardenRules.needleLife : style === "ivory" || style === "crimson" ? bossRules.petalLife : style === "errata"
      ? enemyTuning.errata.projectileLife
      : hostile
        ? 7
        : ink
          ? inkWeapons.pistols.projectileLife
          : 1.5;
  s.style = style;
  s.width = width;
  s.criticalChance = criticalChance;
  s.ownerId = ownerId;
  s.damage = damage;
  s.hostile = hostile;
  s.hits.length = 0;
  s.bounces = bounces;
  s.ink = ink;
  s.age = 0;
  g.shots.push(s);
  return true;
}
export function updateWeapons(g: Game, dt: number, moving: boolean) {
  const p = g.player,
    b = g.build;
  const pow = weaponPower(p),
    range = 1 + (b.passives.range ?? 0) * P.range,
    haste = (1 + (b.passives.haste ?? 0) * P.haste) * g.character.attackSpeed;
  g.attack -= dt;
  g.coneTimer -= dt;
  g.orbitTimer -= dt;
  g.trailTimer -= dt;
  if (g.attack <= 0) {
    const e = nearest(g, p.x, p.z, W.spark.range * range);
    if (e) {
      const n = b.weapons.spark ?? 0;
      if (n) {
        const d = dist(p, e) || 1;
        shoot(
          g,
          p.x,
          p.z,
          ((e.x - p.x) / d) * W.spark.speed,
          ((e.z - p.z) / d) * W.spark.speed,
          (W.spark.damage +
            W.spark.levelDamage * (n - 1) +
            (b.evolved.includes("spark") ? W.spark.evolutionDamage : 0)) *
            pow,
          false,
          b.evolved.includes("spark")
            ? W.spark.chainJumps
            : (b.passives.bounce ?? 0) + (n === W.spark.max ? 1 : 0),
          undefined,
          b.evolved.includes("spark") ? "ember-chain" : undefined,
        );
        g.attack = W.spark.interval / haste;
      }
    }
  }
  const orbit = b.weapons.orbit ?? 0;
  if (orbit) {
    const sun = b.evolved.includes("orbit");
    g.grid.query(
      p.x,
      p.z,
      (sun ? W.orbit.sunRadius : W.orbit.radius + 1) * range,
      (e) => {
        const d = dist(p, e);
        let hit = sun && d < W.orbit.sunRadius * range;
        if (!sun)
          for (let i = 0; i < orbit; i++) {
            const a = g.time * 2.4 + (i / orbit) * Math.PI * 2;
            const x = p.x + Math.cos(a) * W.orbit.radius * range,
              z = p.z + Math.sin(a) * W.orbit.radius * range;
            if (Math.hypot(e.x - x, e.z - z) < e.radius + W.orbit.contactRadius)
              hit = true;
          }
        if (hit && e.contact <= 0) {
          hurt(g, e, (sun ? W.orbit.sunDamage : W.orbit.damage) * pow);
          e.contact = W.orbit.interval / g.character.attackSpeed;
        }
      },
    );
  }
  if (b.evolved.includes("orbit"))
    g.grid.query(p.x, p.z, W.orbit.pullRadius, (e) => {
      const d = dist(p, e);
      if (!e.attack && d > 1 && d < W.orbit.pullRadius) {
        const force = (W.orbit.pullSpeed * dt) / d;
        moveAroundStacks(
          e,
          (p.x - e.x) * force,
          (p.z - e.z) * force,
          e.radius,
          C.arena - 0.5,
          false, g.scenario.obstacles,
        );
      }
    });
  const cone = b.weapons.cone ?? 0;
  if (cone && g.coneTimer <= 0) {
    const reach = (W.cone.range + W.cone.levelRange * (cone - 1)) * range;
    const e = nearest(g, p.x, p.z, reach);
    if (e) {
      const angle = Math.atan2(e.z - p.z, e.x - p.x);
      g.coneTimer = W.cone.interval / haste;
      g.grid.query(p.x, p.z, reach, (en) => {
        const a = Math.atan2(en.z - p.z, en.x - p.x);
        const diff = Math.atan2(Math.sin(a - angle), Math.cos(a - angle));
        if (
          Math.abs(diff) < W.cone.halfAngle &&
          dist(en, p) < reach + en.radius
        )
          hurt(
            g,
            en,
            (W.cone.damage + W.cone.levelDamage * (cone - 1)) *
              pow *
              (1 + P.durationDamage * (b.passives.duration ?? 0)),
          );
      });
      g.effect("cone", p.x, p.z, reach, 0.3, angle);
    }
  }
  if (b.evolved.includes("cone") && moving && g.trailTimer <= 0) {
    g.trailTimer = W.cone.trailInterval;
    g.effect(
      "trail",
      p.x,
      p.z,
      1,
      W.cone.trailDuration * (1 + P.durationTime * (b.passives.duration ?? 0)),
      Math.atan2(p.z - g.previousPlayer.z, p.x - g.previousPlayer.x),
    );
  }
  for (const fx of g.effects)
    if (fx.kind === "trail")
      g.grid.query(fx.x, fx.z, fx.radius, (e) => {
        if (dist(fx, e) < fx.radius + e.radius)
          hurt(g, e, W.cone.trailDamage * pow * dt, "quiet");
      });
}
export function sweptEnemyContact(
  x: number,
  z: number,
  endX: number,
  endZ: number,
  e: Pick<Enemy, "x" | "z" | "radius">,
  width: number,
) {
  const dx = endX - x;
  const dz = endZ - z;
  const ox = x - e.x;
  const oz = z - e.z;
  const radius = e.radius + width;
  const startDistance = ox * ox + oz * oz - radius * radius;
  if (startDistance <= 0) return 0;
  const lengthSq = dx * dx + dz * dz;
  const toward = ox * dx + oz * dz;
  const discriminant = toward * toward - lengthSq * startDistance;
  if (!lengthSq || discriminant < 0) return Infinity;
  const entry = (-toward - Math.sqrt(discriminant)) / lengthSq;
  return entry >= 0 ? entry : Infinity;
}

export function updateShots(
  g: Game,
  dt: number,
  previousPlayer: { x: number; z: number } = g.player,
  waveRadius = 0,
) {
  const page = g.blankPage;
  const piercing = g.abilities.invulnerable(g.time);
  const protectedFraction = dt > 0 ? clamp(g.abilities.protectionRemaining(g.time - dt) / dt, 0, 1) : 0;
  const vulnerableFrom = protectedFraction > 0 ? g.player : previousPlayer;
  for (const s of g.shots) {
    const startX = s.previousX = s.x;
    const startZ = s.previousZ = s.z;
    s.life -= dt;
    s.age = (s.age ?? 0) + dt;
    s.x += s.vx * dt;
    s.z += s.vz * dt;
    if (s.life <= 0) continue;
    if (s.hostile) {
      if (
        page && waveRadius > 0 &&
        segmentDistanceSq(startX, startZ, s.x, s.z, page.x, page.z) <= waveRadius ** 2
      ) {
        if (page.erased.length < 20) {
          const impact = sweptEnemyContact(startX, startZ, s.x, s.z, {
            x: page.x, z: page.z, radius: waveRadius,
          }, 0);
          const u = clamp(impact, 0, 1);
          page.erased.push({ x: startX + (s.x - startX) * u, z: startZ + (s.z - startZ) * u, at: g.time });
        }
        s.life = 0;
        continue;
      }
      // Tachadura passes through projectiles without consuming them.
      if (piercing) continue;
      if (segmentDistanceSq(
        startX + (s.x - startX) * protectedFraction - vulnerableFrom.x,
        startZ + (s.z - startZ) * protectedFraction - vulnerableFrom.z,
        s.x - g.player.x, s.z - g.player.z, 0, 0,
      ) < (s.style === "thorn" ? gardenRules.needleRadius : .65) ** 2) {
        g.takeDamage(s.damage, false, g.enemies.find(e=>e.id===s.ownerId));
        s.life = 0;
      }
      continue;
    }
    let hit: Enemy | undefined;
    let first = Infinity;
    // Swept collision gives the shot to the first target along its path.
    const dx = s.x - startX;
    const dz = s.z - startZ;
    const lengthSq = dx * dx + dz * dz;
    const query = Math.sqrt(lengthSq) / 2 + 2.5;
    g.grid.query((s.x + startX) / 2, (s.z + startZ) / 2, query, (e) => {
      if (s.hits.includes(e.id)) return;
      const contact = sweptEnemyContact(startX, startZ, s.x, s.z, e, s.width ?? 0.22);
      if (contact >= 0 && contact <= 1 && contact < first) {
        first = contact;
        hit = e;
      }
    });
    if (hit) {
      const e = hit as Enemy;
      hurt(g, e, s.damage, s.ink ? "ink-hit" : "hit", true, s.criticalChance);
      s.hits.push(e.id);
      if (s.bounces > 0) {
        const range = s.ink
          ? inkWeapons.pistols.bounceRadius
          : W.spark.bounceRange;
        const next = nearest(g, e.x, e.z, range, s.hits);
        if (next) {
          s.bounces--;
          const d = dist(e, next) || 1;
          const speed = s.ink ? PISTOL_SPEED : W.spark.speed;
          s.x = e.x;
          s.z = e.z;
          s.vx = ((next.x - e.x) / d) * speed;
          s.vz = ((next.z - e.z) / d) * speed;
          if (s.ink) s.damage *= inkWeapons.pistols.bounceMultiplier;
          else s.life = 0.6;
          if (s.style === "ember-chain") {
            g.effect("ember-link", e.x, e.z, d, 0.24, Math.atan2(s.vz, s.vx));
          } else g.effect("chain", e.x, e.z, 0.5, 0.16);
        } else s.life = 0;
      } else s.life = 0;
    }
  }
  const keep: Shot[] = [];
  for (const s of g.shots) {
    if (s.life > 0 && Math.abs(s.x) < 30 && Math.abs(s.z) < 30) keep.push(s);
    else g.shotPool.push(s);
  }
  g.shots = keep;
}
