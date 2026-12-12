import { stackRayDistance } from "./archive-layout";
import { dashTuning, playerRadius } from "./character-config";
import { C, clamp } from "./config";
import type { Game } from "./model";

export interface Point { x: number; z: number }

interface Dash { id: number; started: number; origin: Point; direction: Point; distance: number }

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

function along(segment: Pick<Dash, "origin" | "direction" | "distance">, progress: number) {
  return {
    x: clamp(segment.origin.x + segment.direction.x * segment.distance * progress, -playerWall, playerWall),
    z: clamp(segment.origin.z + segment.direction.z * segment.distance * progress, -playerWall, playerWall),
  };
}

export class PlayerAbilities {
  private serial = 0;
  private facing: Point = { x: 0, z: 1 };
  private dashReady = 0;
  dash?: Dash;

  reset() {
    this.facing = { x: 0, z: 1 };
    this.dashReady = 0;
    this.dash = undefined;
  }

  remember(dx: number, dz: number) {
    this.facing = normalized({ x: dx, z: dz }) ?? this.facing;
  }

  activateDash(g: Game, axis?: Point) {
    if (g.state !== "playing" || g.player.hp <= 0 ||
        g.time + epsilon < this.dashReady || this.dashActive(g.time))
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

  advanceMovement(g: Game, dt: number) {
    const dash = this.dash;
    if (dash && g.time - dash.started - dt < dashTuning.duration - epsilon) {
      Object.assign(g.player, along(dash, clamp((g.time - dash.started) / dashTuning.duration, 0, 1)));
      return true;
    }
    if (dash && g.time - dash.started >= dashTuning.afterimage) this.dash = undefined;
    return false;
  }
}
