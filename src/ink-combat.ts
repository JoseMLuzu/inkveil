import { passiveValue } from "./passive-config";
import { secondaryHit, hurt, nearest, shoot } from "./combat";
import { C, clamp, dist } from "./config";
import {
  INK_FRAMES,
  castWeaponIds,
  inkWeapons,
  inkStatus,
  type CastWeaponId,
} from "./ink-config";
import { addBleed, infect } from "./ink-status";
import {
  aimPistol,
  angleDifference,
  idlePistolAim,
  pistolBarrels,
  pistolMuzzle,
  PISTOL_SPEED,
} from "./pistol-pose";
import { weaponScale } from "./player";
import type { Game } from "./model";
import type { Enemy } from "./types";

export interface InkCast {
  weapon: CastWeaponId;
  level: number; // Índice de la tabla de niveles, fijado al comenzar la secuencia.
  starts: number;
  event: number;
  targetId: number;
  targetX: number;
  targetZ: number;
  angle: number;
  rangeScale: number;
  damageScale: number;
  durationScale: number;
  criticalChance: number;
  damage: number;
  events: number[];
  duration: number;
}
export interface InkImpact {
  weapon: Exclude<CastWeaponId, "pistols"> | "kusarigama";
  x: number;
  z: number;
  angle: number;
  radius: number;
  starts: number;
  ends: number;
}

const EPSILON = 1e-8;

function timeline(id: CastWeaponId, level: number) {
  const spec = inkWeapons[id];
  const count =
    id === "katana"
      ? inkWeapons.katana.levels[level].cuts
      : id === "pistols"
        ? inkWeapons.pistols.levels[level].volleys
        : id === "inkwell"
          ? inkWeapons.inkwell.levels[level].splashes
          : id === "seal"
            ? inkWeapons.seal.levels[level].stamps
            : 1;
  const interval = id === "brush" ? 0 : inkWeapons[id].interval;
  const last = spec.windup + (count - 1) * interval;
  const duration = last + spec.finish;
  const cooldown =
    id === "brush" || id === "inkwell"
      ? inkWeapons[id].cooldown
      : id === "katana"
        ? duration + inkWeapons.katana.levels[level].cooldown
        : inkWeapons[id].levels[level].cooldown;
  return {
    events: Array.from({ length: count }, (_, i) => spec.windup + i * interval),
    duration,
    cooldown,
  };
}

export const castFrame = (cast: InkCast, time: number) => {
  const age = time - cast.starts;
  const spec = inkWeapons[cast.weapon];
  if (cast.weapon === "pistols") return age * spec.fps;
  // Play wind-up and impact frames for each hit in the sequence.
  const active = Math.min(cast.events.length - 1, cast.event);
  const target = cast.events[active];
  const before = active ? cast.events[active - 1] : 0;
  if (age < target) return (3 * (age - before)) / (target - before);
  return 3 + (INK_FRAMES - 3) * Math.min(1, (age - target) / spec.finish);
};

function highestHealth(g: Game, range: number) {
  let best: Enemy | undefined;
  let bestDistance = Infinity;
  g.grid.query(g.player.x, g.player.z, range, (enemy) => {
    const d = dist(enemy, g.player);
    if (d > range) return;
    if (
      !best ||
      enemy.hp > best.hp ||
      (enemy.hp === best.hp && d < bestDistance)
    ) {
      best = enemy;
      bestDistance = d;
    }
  });
  return best;
}

function followSealTarget(g: Game, cast: InkCast) {
  const range = inkWeapons.seal.range;
  const existing = g.enemies.find((e) => e.id === cast.targetId && e.hp > 0);
  const target =
    existing && dist(g.player, existing) <= range
      ? existing
      : highestHealth(g, range);
  if (target) {
    cast.targetId = target.id;
    cast.targetX = target.x;
    cast.targetZ = target.z;
  } else cast.targetId = -1;
  return target;
}

function release(g: Game, cast: InkCast, event: number, pistolTarget?: Enemy) {
  const p = g.player;
  switch (cast.weapon) {
    case "pistols": {
      const spec = inkWeapons.pistols;
      const level = spec.levels[cast.level];
      const barrels = level.simultaneous
        ? pistolBarrels
        : [pistolBarrels[event % 2]];
      for (const barrel of barrels) {
        const current =
          g.pistolAim?.barrels[barrel] ?? idlePistolAim(cast.angle);
        const aim = pistolTarget
          ? aimPistol(p, pistolTarget, barrel, current.angle)
          : current;
        const muzzle = pistolMuzzle(p, aim, barrel);
        const { angle, reach } = aim;
        if (
          shoot(
            g,
            muzzle.x,
            muzzle.z,
            Math.cos(angle) * PISTOL_SPEED,
            Math.sin(angle) * PISTOL_SPEED,
            cast.damage,
            false,
            level.bounces,
            barrel === 0 ? "black" : "white",
            undefined,
            0.22 * cast.rangeScale,
            cast.criticalChance,
          )
        ) {
          g.pistolFlashes[barrel] = { ...muzzle, angle, reach, at: g.time };
          g.feedback.special("pistols", g.time);
        }
      }
      break;
    }
    case "katana": {
      g.feedback.special("katana", g.time);
      const spec = inkWeapons.katana;
      const level = spec.levels[cast.level];
      const radius = spec.range * cast.rangeScale;
      const existing = g.enemies.find(
        (e) => e.id === cast.targetId && e.hp > 0 && dist(e, p) <= radius,
      );
      const target = existing ?? nearest(g, p.x, p.z, radius);
      if (target) {
        cast.angle = Math.atan2(target.z - p.z, target.x - p.x);
        cast.targetId = target.id;
      }
      const angle = cast.angle + (event % 2 === 1 ? 0.11 : -0.06);
      g.addInkImpact(
        "katana",
        p.x,
        p.z,
        angle,
        radius * (level.halfAngle > 0.8 ? 1.18 : 1),
        0.3,
        0.12,
      );
      g.grid.query(p.x, p.z, radius + 2, (enemy) => {
        const d = dist(p, enemy);
        const off = angleDifference(
          angle,
          Math.atan2(enemy.z - p.z, enemy.x - p.x),
        );
        if (
          d > radius + enemy.radius ||
          (Math.abs(off) > level.halfAngle && d > enemy.radius)
        )
          return;
        const stacks = addBleed(enemy, g.time, cast.durationScale, cast.damageScale);
        hurt(g, enemy, cast.damage, "ink-hit", true, cast.criticalChance);
        if (level.detonate && event === cast.events.length - 1) {
          hurt(
            g,
            enemy,
            stacks * inkStatus.bleed.detonationPerStack * cast.damageScale,
            "ink-hit",
          );
          g.addInkImpact("inkwell", enemy.x, enemy.z, 0, 1.32, 0.32);
        }
      });
      break;
    }
    case "brush": {
      g.feedback.special("brush", g.time);
      const spec = inkWeapons.brush;
      const level = spec.levels[cast.level];
      const angle = level.crossed ? [-spec.crossAngle, spec.crossAngle] : [0];
      const length = spec.range * cast.rangeScale;
      for (const deviation of angle) {
        const side = Math.sin(deviation) * length * 0.5;
        if (g.paint.length >= inkStatus.paintCap) g.paint.shift();
        g.paint.push({
          x: p.x + Math.sin(cast.angle) * side,
          z: p.z - Math.cos(cast.angle) * side,
          angle: cast.angle + deviation,
          length,
          width: spec.width * level.widthScale * cast.rangeScale,
          slow: level.slow,
          damage: cast.damage,
          starts: g.time,
          ends: g.time + level.duration * cast.durationScale,
        });
      }
      break;
    }
    case "seal": {
      const target = followSealTarget(g, cast);
      if (!target) break;
      g.feedback.special("seal", g.time);
      const level = inkWeapons.seal.levels[cast.level];
      const radius = level.radius * cast.rangeScale;
      g.addInkImpact(
        "seal",
        target.x,
        target.z,
        cast.angle,
        radius,
        inkWeapons.seal.markTime,
      );
      g.grid.query(target.x, target.z, radius + 2, (enemy) => {
        if (dist(target, enemy) > radius + enemy.radius) return;
        hurt(g, enemy, cast.damage, "ink-hit", true, cast.criticalChance);
        if (level.condemn && enemy.hp > 0)
          (enemy.ink ??= {}).condemnedUntil =
            g.time + inkStatus.condemn.duration * cast.durationScale;
      });
      break;
    }
    case "inkwell": {
      const spec = inkWeapons.inkwell;
      const level = spec.levels[cast.level];
      const reach = spec.range;
      const radius = spec.radius * cast.rangeScale;
      let target: Enemy | undefined;
      if (event === 0) {
        target =
          g.enemies.find(
            (e) => e.id === cast.targetId && e.hp > 0 && dist(e, p) <= reach,
          ) ?? nearest(g, p.x, p.z, reach);
      } else {
        let best: number = reach;
        g.grid.query(p.x, p.z, reach, (enemy) => {
          const d = dist(enemy, p);
          if (
            enemy.id !== cast.targetId &&
            d < best &&
            Math.hypot(enemy.x - cast.targetX, enemy.z - cast.targetZ) >=
              Math.max(2 * radius, spec.differentGroup)
          ) {
            target = enemy;
            best = d;
          }
        });
        if (!target) break;
      }
      if (target) {
        cast.targetId = target.id;
        cast.targetX = target.x;
        cast.targetZ = target.z;
      }
      g.feedback.special("inkwell", g.time);
      g.addInkImpact(
        "inkwell",
        cast.targetX,
        cast.targetZ,
        cast.angle,
        radius,
        0.46,
      );
      const spot = { x: cast.targetX, z: cast.targetZ };
      g.grid.query(spot.x, spot.z, radius + 2, (enemy) => {
        if (dist(enemy, spot) > radius + enemy.radius) return;
        infect(enemy, g.time, {
          damage: level.dot * C.basePower * cast.damageScale,
          spread: level.spread,
          duration: inkStatus.infection.duration * cast.durationScale,
          blastDamage: inkStatus.infection.blastDamage * cast.damageScale,
          early: level.early,
        });
        hurt(g, enemy, cast.damage, "ink-hit", true, cast.criticalChance);
      });
      break;
    }
  }
}

export function updateInkWeapons(g: Game, dt: number) {
  g.inkImpacts = g.inkImpacts.filter((impact) => impact.ends > g.time);
  g.inkLinks = g.inkLinks.filter((link) => g.time - link.starts < 0.32);
  const p = g.player;
  const { passives } = g.build;
  const rangeScale = 1 + g.stat("range");
  const pistolTarget = g.build.weapons.pistols
    ? nearest(g, p.x, p.z, inkWeapons.pistols.range)
    : undefined;
  if (pistolTarget) {
    const angle = Math.atan2(pistolTarget.z - p.z, pistolTarget.x - p.x);
    const desired = [
      aimPistol(p, pistolTarget, 0, angle),
      aimPistol(p, pistolTarget, 1, angle),
    ] as const;
    const aim = (g.pistolAim ??= {
      angle,
      barrels: [{ ...desired[0] }, { ...desired[1] }],
    });
    const maxTurn = dt * 20;
    aim.angle += clamp(angleDifference(aim.angle, angle), -maxTurn, maxTurn);
    for (const barrel of pistolBarrels) {
      const current = aim.barrels[barrel];
      const next = desired[barrel];
      current.angle += clamp(
        angleDifference(current.angle, next.angle),
        -maxTurn,
        maxTurn,
      );
      current.reach = next.reach;
    }
  } else if (g.pistolAim) {
    for (const barrel of g.pistolAim.barrels)
      barrel.reach +=
        (idlePistolAim(barrel.angle).reach - barrel.reach) *
        Math.min(1, dt * 10);
  }

  for (const weapon of castWeaponIds) {
    const owned = g.build.weapons[weapon] ?? 0;
    if (!owned) continue;
    const level = owned - 1;
    const spec = inkWeapons[weapon];
    const current = g.inkCasts[weapon];
    if (current) {
      const age = g.time - current.starts;
      if (weapon === "seal" && current.event < current.events.length)
        followSealTarget(g, current);
      while (
        current.event < current.events.length &&
        age + EPSILON >= current.events[current.event]
      )
        release(g, current, current.event++, pistolTarget);
      if (age + EPSILON < current.duration) continue;
      delete g.inkCasts[weapon];
    }
    if (g.time + EPSILON < (g.inkReady[weapon] ?? 0)) continue;
    const reach = weapon === "katana" || weapon === "brush" ? spec.range * rangeScale : spec.range;
    const target =
      weapon === "pistols"
        ? pistolTarget
        : weapon === "seal"
          ? highestHealth(g, reach)
          : nearest(g, p.x, p.z, reach);
    if (!target) continue;
    const angle = Math.atan2(target.z - p.z, target.x - p.x);
    if (
      weapon === "pistols" &&
      g.pistolAim &&
      Math.abs(angleDifference(g.pistolAim.angle, angle)) > 0.3
    )
      continue;
    const timing = timeline(weapon, level);
    const damageScale = weaponScale(p) * (1 + passiveValue(passives, "damage"));
    g.inkCasts[weapon] = {
      weapon,
      level,
      starts: g.time,
      event: 0,
      targetId: target.id,
      targetX: target.x,
      targetZ: target.z,
      angle,
      damage: spec.levels[level].damage * C.basePower * damageScale,
      rangeScale,
      damageScale,
      durationScale: 1 + g.stat("persistence"),
      criticalChance: g.stat("critical"),
      events: timing.events,
      duration: timing.duration,
    };
    for (const echo of g.relic.plan(g, target)) {
      const original = g.inkCasts[weapon]!;
      const copy = { ...original, starts:g.time+echo.delay, criticalChance:secondaryHit,
        damage:original.damage*echo.ratio, damageScale:original.damageScale*echo.ratio };
      copy.events.forEach((at, index) => g.relic.after(g,echo,at,()=>{
        if (!g.build.weapons[weapon]) return;
        if (weapon === "seal") followSealTarget(g,copy);
        release(g,copy,index,weapon==="pistols"?nearest(g,p.x,p.z,inkWeapons.pistols.range):undefined);
      }));
    }
    g.inkReady[weapon] = g.time + timing.cooldown * g.weaponIntervalScale;
  }
}
