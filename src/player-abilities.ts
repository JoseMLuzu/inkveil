import { stackRayDistance } from "./archive-layout";
import {
  dashTuning, playerRadius, tachaduraImpact, tachaduraTravelEnd, ultimateHitCueCap,
  tachaduraTuning as cutTuning,
} from "./character-config";
import { hurt } from "./combat";
import { C, clamp } from "./config";
import { Kind, segmentDistanceSq } from "./enemy-clips";
import { inkStatus } from "./ink-config";
import { addBleed } from "./ink-status";
import type { Game } from "./model";
import type { Enemy } from "./types";

export interface Point { x: number; z: number }

export interface CutSegment {
  origin: Point;
  direction: Point;
  distance: number;
  end: Point;
  hits: Set<number>;
}

interface Dash { id: number; started: number; origin: Point; direction: Point; distance: number }

export interface Tachadura {
  id: number;
  started: number;
  segments: CutSegment[];
  width: number;
  damageScale: number;
  closed: boolean;
}

const epsilon = 1e-7;
const playerWall = C.arena - 1;

function normalized(direction?: Point) {
  const length = direction && Math.hypot(direction.x, direction.z);
  return direction && length && Number.isFinite(length) && length > epsilon
    ? { x: direction.x / length, z: direction.z / length }
    : undefined;
}

function travelDistance(origin: Point, direction: Point, max: number) {
  const edge = (position: number, velocity: number) => velocity === 0
    ? Infinity
    : (Math.sign(velocity) * playerWall - position) / velocity;
  return Math.max(0, Math.min(
    max,
    edge(origin.x, direction.x),
    edge(origin.z, direction.z),
    stackRayDistance(origin.x, origin.z, direction.x, direction.z, playerRadius),
  ));
}

export function cutProgress(age: number, index: number) {
  const fraction = clamp((age - cutTuning.prepare) / cutTuning.travel - index, 0, 1);
  return 1 - (1 - fraction) ** 2;
}

function along(segment: Pick<CutSegment, "origin" | "direction" | "distance">, progress: number) {
  return {
    x: clamp(segment.origin.x + segment.direction.x * segment.distance * progress, -playerWall, playerWall),
    z: clamp(segment.origin.z + segment.direction.z * segment.distance * progress, -playerWall, playerWall),
  };
}

function cutTouches(segment: CutSegment, from: Point, to: Point, enemy: Enemy, width: number) {
  return segment.distance > epsilon &&
    segmentDistanceSq(from.x, from.z, to.x, to.z, enemy.x, enemy.z) <= (width / 2 + enemy.radius) ** 2;
}

export function onTachadura(cast: Tachadura, enemy: Enemy) {
  return cast.segments.some((segment) => cutTouches(segment, segment.origin, segment.end, enemy, cast.width));
}

export class PlayerAbilities {
  private serial = 0;
  private facing: Point = { x: 0, z: 1 };
  private dashReady = 0;
  dash?: Dash;
  tachadura?: Tachadura;

  reset() {
    this.facing = { x: 0, z: 1 };
    this.dashReady = 0;
    this.dash = this.tachadura = undefined;
  }

  remember(dx: number, dz: number) {
    this.facing = normalized({ x: dx, z: dz }) ?? this.facing;
  }

  activateDash(g: Game, axis?: Point) {
    if (g.state !== "playing" || g.player.hp <= 0 ||
        g.time + epsilon < this.dashReady || this.dashActive(g.time) || this.movementLocked(g.time))
      return false;

    const origin = { x: g.player.x, z: g.player.z };
    const direction = normalized(axis) ?? this.facing;
    const distance = travelDistance(origin, direction, dashTuning.distance);
    if (distance <= epsilon) return false;
    this.dash = { id: ++this.serial, started: g.time, origin, direction, distance };
    this.dashReady = g.time + dashTuning.cooldown;
    return true;
  }

  dashActive(time: number) {
    return !!this.dash && time - this.dash.started < dashTuning.duration - epsilon;
  }

  activateTachadura(g: Game, aim: Point | undefined, widthScale: number, damageScale: number) {
    let origin = { x: g.player.x, z: g.player.z };
    const heading = normalized(aim) ?? this.facing;
    const base = Math.atan2(heading.z, heading.x);
    const segments = cutTuning.angles.map((offset) => {
      const direction = { x: Math.cos(base + offset), z: Math.sin(base + offset) };
      const distance = travelDistance(origin, direction, dashTuning.distance * cutTuning.distanceScale);
      const path = { origin, direction, distance };
      const end = along(path, 1);
      origin = end;
      return { ...path, end, hits: new Set<number>() };
    });
    this.tachadura = {
      id: ++this.serial, started: g.time, segments, width: cutTuning.width * widthScale, damageScale, closed: false,
    };
  }

  private movementLocked(time: number) {
    return this.tachadura && time - this.tachadura.started < tachaduraTravelEnd - epsilon;
  }

  invulnerable(time: number) {
    return this.protectionRemaining(time) > 0;
  }

  protectionRemaining(time: number) {
    const cast = this.tachadura;
    if (!cast) return 0;
    const age = time - cast.started;
    const index = Math.floor((age - cutTuning.prepare + epsilon) / cutTuning.travel);
    if (index < 0 || (cast.segments[index]?.distance ?? 0) <= epsilon) return 0;
    let end = index + 1;
    while ((cast.segments[end]?.distance ?? 0) > epsilon) end++;
    return Math.max(0, cast.started + cutTuning.prepare + end * cutTuning.travel - time);
  }

  advanceMovement(g: Game, dt: number) {
    const cast = this.tachadura;
    if (cast && g.time - dt - cast.started < tachaduraTravelEnd - epsilon) {
      const age = g.time - cast.started;
      const index = clamp(Math.floor((age - cutTuning.prepare) / cutTuning.travel), 0, cast.segments.length - 1);
      Object.assign(g.player, along(cast.segments[index], cutProgress(age, index)));
      return true;
    }
    const dash = this.dash;
    if (dash && g.time - dash.started - dt < dashTuning.duration - epsilon) {
      Object.assign(g.player, along(dash, clamp((g.time - dash.started) / dashTuning.duration, 0, 1)));
      return true;
    }
    if (dash && g.time - dash.started >= dashTuning.afterimage) this.dash = undefined;
    return false;
  }

  resolve(g: Game, dt: number) {
    if (g.player.hp <= 0) return;
    if (this.tachadura) this.resolveTachadura(g, this.tachadura, dt);
  }

  private resolveTachadura(g: Game, cast: Tachadura, dt: number) {
    const age = g.time - cast.started;
    const reference = cutTuning.referenceDamage * cast.damageScale;
    for (const [index, segment] of cast.segments.entries()) {
      const starts = cutTuning.prepare + index * cutTuning.travel;
      if (segment.distance <= epsilon || age < starts - epsilon || age - dt >= starts + cutTuning.travel - epsilon)
        continue;
      if (age - dt < starts - epsilon) g.feedback.special("ink-dash", g.time);
      const before = cutProgress(age - dt, index);
      const now = cutProgress(age, index);
      if (now <= before) continue;
      const from = along(segment, before);
      const to = along(segment, now);
      for (const enemy of g.enemies) {
        if (enemy.hp <= 0 || segment.hits.has(enemy.id) ||
            !cutTouches(segment, from, to, enemy, cast.width)) continue;
        segment.hits.add(enemy.id);
        hurt(g, enemy, reference * cutTuning.passMultiplier,
          segment.hits.size <= ultimateHitCueCap ? "ink-hit" : "quiet", false, 0, true);
      }
    }
    if (!cast.closed && age >= tachaduraImpact - epsilon) {
      cast.closed = true;
      if (cast.segments.some((segment) => segment.distance > epsilon)) {
        g.feedback.special("ink-seam", g.time);
        let cues = 0;
        for (const enemy of g.enemies) {
          if (enemy.hp <= 0 || !onTachadura(cast, enemy)) continue;
          const style = enemy.kind === Kind.boss || cues++ < ultimateHitCueCap ? "ink-hit" : "quiet";
          hurt(g, enemy, reference * cutTuning.closingMultiplier, style, false, 0, true);
          if (enemy.hp > 0) addBleed(enemy, g.time, cutTuning.bleedDuration / inkStatus.bleed.duration, cast.damageScale, true);
        }
      }
    }
    if (age >= tachaduraImpact + cutTuning.residue) this.tachadura = undefined;
  }
}
