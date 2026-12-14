import { hurt } from "./combat";
import { dist } from "./config";
import { inkStatus, inkWeapons } from "./ink-config";
import type { Game } from "./model";
import type { Enemy } from "./types";

const EPSILON = 1e-8;
export type InkEnemyState = {
  bleed?: { stacks: number; ends: number; next: number; damageScale?: number; ultimateUntil?: number };
  infection?: {
    damage: number;
    spread: number;
    early: boolean;
    duration?: number;
    blastDamage?: number;
    ends: number;
    next: number;
  };
  exploded?: boolean;
  condemnedUntil?: number;
  paintTick?: number;
  sickleBladeAt?: number;
  sickleChainAt?: number;
};
type Infection = NonNullable<InkEnemyState["infection"]>;
export type InfectionEvent = {
  x: number;
  z: number;
  source: number;
  infection: Infection;
  blast: boolean;
};
export type InkLink = {
  fromX: number;
  fromZ: number;
  x: number;
  z: number;
  starts: number;
};

export function addBleed(e: Enemy, time: number, durationScale = 1, damageScale = 1, ultimate = false) {
  const state = (e.ink ??= {});
  const old = state.bleed;
  state.bleed = {
    stacks: Math.min(
      inkStatus.bleed.cap,
      (old && old.ends > time ? old.stacks : 0) + 1,
    ),
    ends: time + inkStatus.bleed.duration * durationScale,
    damageScale,
    ultimateUntil: ultimate ? time + inkStatus.bleed.duration * durationScale : old?.ultimateUntil,
    next: old && old.ends > time ? old.next : time + inkStatus.bleed.interval,
  };
  return state.bleed.stacks;
}

export function infect(
  e: Enemy,
  time: number,
  payload: Pick<Infection, "damage" | "spread" | "early" | "duration" | "blastDamage">,
) {
  const state = (e.ink ??= {});
  const old = state.infection;
  state.infection = {
    damage: Math.max(
      payload.damage,
      old?.ends && old.ends > time ? old.damage : 0,
    ),
    spread: Math.max(
      payload.spread,
      old?.ends && old.ends > time ? old.spread : 0,
    ),
    early: payload.early || (!!old?.early && old.ends > time),
    duration: payload.duration,
    blastDamage: payload.blastDamage,
    ends: time + (payload.duration ?? inkStatus.infection.duration),
    next:
      old && old.ends > time ? old.next : time + inkStatus.infection.interval,
  };
}

export function queueSpread(g: Game, e: Enemy, blast: boolean) {
  const infection = e.ink?.infection;
  if (
    infection &&
    infection.ends + EPSILON >= g.time &&
    g.infectionEvents.length < inkStatus.infection.queueCap
  )
    g.infectionEvents.push({ x: e.x, z: e.z, source: e.id, infection, blast });
}

export function updateInkStatuses(g: Game) {
  const now = g.time;
  const { bleed, infection } = inkStatus;
  const pending = g.infectionEvents.splice(0, infection.eventsPerStep);
  for (const event of pending) {
    if (event.blast) {
      g.addInkImpact(
        "inkwell",
        event.x,
        event.z,
        0,
        infection.blastRadius,
        0.45,
      );
      g.grid.query(event.x, event.z, infection.blastRadius + 2, (e) => {
        if (
          e.id !== event.source &&
          dist(event, e) <= infection.blastRadius + e.radius
        ) {
          // Infect before applying damage so a kill can spread infection on the next step.
          infect(e, now, event.infection);
          hurt(g, e, event.infection.blastDamage ?? infection.blastDamage, "ink-hit");
        }
      });
    }
    const targets: Enemy[] = [];
    g.grid.query(event.x, event.z, event.infection.spread, (e) => {
      if (e.id !== event.source && dist(event, e) <= event.infection.spread)
        targets.push(e);
    });
    targets.sort((a, b) => dist(event, a) - dist(event, b) || a.id - b.id);
    for (const target of targets.slice(0, infection.maxSpread)) {
      infect(target, now, event.infection);
      if (g.inkLinks.length < 64)
        g.inkLinks.push({
          fromX: event.x,
          fromZ: event.z,
          x: target.x,
          z: target.z,
          starts: now,
        });
    }
  }

  for (const e of g.enemies) {
    const status = e.ink;
    if (e.hp <= 0 || !status) continue;
    const b = status.bleed;
    if (b && b.next <= now + EPSILON && b.next <= b.ends + EPSILON) {
      hurt(g, e, b.stacks * bleed.damagePerStack * (b.damageScale ?? 1), "ink-hit", true, undefined,
        b.ultimateUntil !== undefined && b.next <= b.ultimateUntil + EPSILON);
      b.next += bleed.interval;
    }
    if (b && now > b.ends + EPSILON) status.bleed = undefined;
    const i = status.infection;
    if (i && i.next <= now + EPSILON && i.next <= i.ends + EPSILON) {
      hurt(g, e, i.damage, "ink-hit");
      i.next += infection.interval;
    }
    if (i && now > i.ends + EPSILON) status.infection = undefined;
    if (
      e.hp > 0 &&
      status.infection?.early &&
      !status.exploded &&
      e.hp / e.maxHp <= infection.threshold
    ) {
      status.exploded = true;
      queueSpread(g, e, true);
    }
  }
}

export type PaintStrip = {
  fusionPaint?: "mural" | "canvas";
  x: number;
  z: number;
  angle: number;
  length: number;
  width: number;
  damage: number;
  slow: number;
  starts: number;
  ends: number;
};

export function paintLength(strip: PaintStrip, time: number) {
  return (
    strip.length *
    Math.min(1, Math.max(0, (time - strip.starts) / inkWeapons.brush.spread))
  );
}

export function updatePaint(g: Game) {
  const now = g.time;
  g.paint = g.paint.filter((strip) => strip.ends > now + EPSILON);
  for (const enemy of g.enemies) {
    enemy.inkSlow = 0;
    if (enemy.hp <= 0) continue;
    let strongest = 0;
    for (const strip of g.paint) {
      const dx = enemy.x - strip.x;
      const dz = enemy.z - strip.z;
      const cos = Math.cos(strip.angle);
      const sin = Math.sin(strip.angle);
      const forward = dx * cos + dz * sin;
      const length = paintLength(strip, now);
      if (
        length <= 0 ||
        forward < -enemy.radius ||
        forward > length + enemy.radius ||
        Math.abs(-dx * sin + dz * cos) > strip.width / 2 + enemy.radius
      )
        continue;
      enemy.inkSlow = Math.max(enemy.inkSlow, strip.slow);
      strongest = Math.max(strongest, strip.damage);
    }
    if (strongest > 0) {
      const status = (enemy.ink ??= {});
      const interval = inkWeapons.brush.interval;
      status.paintTick ??= now + interval;
      if (status.paintTick <= now + EPSILON) {
        hurt(g, enemy, strongest, "ink-hit");
        status.paintTick += interval;
      }
    } else if (enemy.ink) enemy.ink.paintTick = undefined;
  }
}
