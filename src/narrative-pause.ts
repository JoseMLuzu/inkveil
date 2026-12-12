import { narrativeTuning as tuning } from "./character-config";
import { Kind } from "./enemy-clips";
import type { Enemy } from "./types";

export interface NarrativeField {
  x: number;
  z: number;
  width: number;
  depth: number;
  activeAt: number;
  expiresAt: number;
}

export function narrativeDuring(field: NarrativeField | undefined, time: number, dt: number) {
  return field && time < field.expiresAt - 1e-8 && time + dt > field.activeAt + 1e-8
    ? field
    : undefined;
}

export function narrativeContains(field: NarrativeField, x: number, z: number) {
  return Math.abs(x - field.x) <= field.width * 0.5 && Math.abs(z - field.z) <= field.depth * 0.5;
}

// Distances along a straight path are parameterized in seconds at the original velocity.
export function narrativePassage(
  field: NarrativeField,
  x: number, z: number, vx: number, vz: number,
  dt: number, factor: number, time = field.activeAt,
) {
  const starts = Math.max(0, field.activeAt - time);
  const ends = Math.min(dt, field.expiresAt - time);
  if (starts >= ends) return undefined;
  const offsetX = x + vx * starts - field.x;
  const offsetZ = z + vz * starts - field.z;
  const halfWidth = field.width / 2;
  const halfDepth = field.depth / 2;
  if ((!vx && Math.abs(offsetX) > halfWidth) || (!vz && Math.abs(offsetZ) > halfDepth))
    return undefined;

  const nearX = vx ? (-Math.sign(vx) * halfWidth - offsetX) / vx : -Infinity;
  const farX = vx ? (Math.sign(vx) * halfWidth - offsetX) / vx : Infinity;
  const nearZ = vz ? (-Math.sign(vz) * halfDepth - offsetZ) / vz : -Infinity;
  const farZ = vz ? (Math.sign(vz) * halfDepth - offsetZ) / vz : Infinity;
  const entry = starts + Math.max(0, nearX, nearZ);
  const exitAtFullSpeed = starts + Math.min(farX, farZ);
  if (entry >= ends || exitAtFullSpeed <= entry) return undefined;

  const exit = Math.min(ends, entry + (exitAtFullSpeed - entry) / factor);
  const slowed = exit - entry;
  return { entry, exit, elapsed: dt - slowed * (1 - factor) };
}

// Paint supplies its own multiplier. The field changes travel without writing to either source.
export function enemyTravelTime(
  field: NarrativeField | undefined,
  enemy: Enemy,
  vx: number, vz: number, dt: number, time?: number,
) {
  const paintFactor = 1 - enemy.inkSlow;
  const paintedTime = dt * paintFactor;
  if (!field || !paintFactor || enemy.slowImmune || enemy.attack?.slowImmune) return paintedTime;
  const boss = enemy.kind === Kind.boss;
  const fieldFactor = boss ? tuning.bossSpeed : tuning.enemySpeed;
  const floor = boss ? tuning.bossSpeedFloor : tuning.enemySpeedFloor;
  const combined = Math.max(floor, paintFactor * fieldFactor);
  const passage = narrativePassage(field, enemy.x, enemy.z, vx * paintFactor, vz * paintFactor,
    dt, combined / paintFactor, time);
  return passage ? passage.elapsed * paintFactor : paintedTime;
}
