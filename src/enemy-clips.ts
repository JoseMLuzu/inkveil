import { gardenSpecs } from "./garden-config";
import { C, clamp } from "./config";
import { stackRayDistance, type Obstacles } from "./archive-layout";
import locomotion from "./assets/enemy-animations.json";
import attacks from "./assets/attack-animations.json";
import balance from "./assets/enemy-stats.json";

export const Kind = {
  borron: 0,
  tachon: 1,
  errata: 2,
  devorador: 3,
  boss: 4,
  recorte: 5,
} as const;

const ms = (value: number) => value / 1000;
const stats = balance.enemies;
export const playerHitProtection = ms(balance.player.directHitProtectionMs);
export const PLAYER_VISUAL_HEIGHT = 2.65;

export const enemyTuning = {
  borron: {
    trigger: 1.55,
    range: 1.68,
    damage: stats.borron.contactDamage,
    cooldown: ms(stats.borron.cooldownMs),
  },
  tachon: {
    from: 30,
    hitPadding: 0.45,
    trigger: 8.5,
    cooldown: ms(stats.tachon.cooldownMs),
    speed: C.speed * stats.tachon.dashSpeedRatio,
    duration: ms(stats.tachon.dashDurationMs),
    damage: stats.tachon.dashDamage,
    bleedDamage: stats.tachon.bleedDamagePerTick,
    bleedCount: stats.tachon.bleedTicks,
    bleedEvery: ms(stats.tachon.bleedIntervalMs),
  },
  errata: {
    from: 85,
    trigger: 11,
    keepAway: 8,
    speed: C.speed * stats.errata.projectileSpeedRatio,
    projectileLife: ms(stats.errata.projectileLifetimeMs),
    damage: stats.errata.projectileDamage,
    cooldown: ms(stats.errata.cooldownMs),
  },
  devorador: {
    from: 145,
    trigger: 7,
    cooldown: ms(stats.devorador.cooldownMs),
    flight: 0.38,
    puddleLife: ms(stats.devorador.puddleLifetimeMs),
    radius: PLAYER_VISUAL_HEIGHT * stats.devorador.puddleRadiusInPlayerHeights,
    damage: stats.devorador.puddleDamagePerTick,
    every: ms(stats.devorador.puddleIntervalMs),
    cap: 20,
  },
  recorte: {
    from: 105,
    trigger: 4.15,
    radius: PLAYER_VISUAL_HEIGHT * stats.recorte.areaRadiusInPlayerHeights,
    damage: stats.recorte.areaDamage,
    cooldown: ms(stats.recorte.cooldownMs),
  },
};

// Walk speeds leave room to dodge in the enclosed arena.
export const enemySpecs = [
  {
    hp: stats.borron.hp,
    speed: C.speed * stats.borron.speedRatio * 0.68,
    radius: 0.55,
    contact: 0,
  },
  {
    hp: stats.tachon.hp,
    speed: C.speed * stats.tachon.speedRatio * 0.74,
    radius: 0.45,
    contact: stats.tachon.contactDamage,
  },
  {
    hp: stats.errata.hp,
    speed: C.speed * stats.errata.speedRatio * 0.85,
    radius: 0.6,
    contact: stats.errata.contactDamage,
  },
  {
    hp: stats.devorador.hp,
    speed: C.speed * stats.devorador.speedRatio * 0.68,
    radius: 0.8,
    contact: stats.devorador.contactDamage,
  },
  { hp: 2300, speed: 0.9, radius: 1.8, contact: 25 },
  {
    hp: stats.recorte.hp,
    speed: C.speed * stats.recorte.speedRatio * 0.8,
    radius: 0.88,
    contact: stats.recorte.contactDamage,
  },
  ...gardenSpecs,
];

function move(id: string) {
  return locomotion.assets.find((asset) => asset.id === id)!.fps!;
}

function clip(id: string) {
  const asset = attacks.assets.find((asset) => asset.id === id)!;
  const frames = asset.frameDurationsMs.map(ms);
  return {
    frames,
    duration: frames.reduce((sum, frame) => sum + frame, 0),
    event: ms(asset.eventAtMs ?? 0),
  };
}

export const walkFps = [
  move("borron-walk"),
  move("tachon-run"),
  move("errata-float"),
  move("devorador-crawl"),
  0,
  move("recorte-walk"),
];
export const attackClips = [
  clip("borron-attack"),
  clip("tachon-attack"),
  clip("errata-attack"),
  clip("devorador-attack"),
  undefined,
  clip("recorte-area"),
];
export const puddleClip = clip("devorador-puddle");

export function clipFrame(frames: readonly number[], age: number) {
  age += 1e-8;
  for (let i = 0; i < frames.length - 1; i++) {
    if (age < frames[i]) return i;
    age -= frames[i];
  }
  return frames.length - 1;
}

export function puddleRadius(age: number) {
  const opening = clamp(age / 0.36, 0, 1);
  const drying = clamp((enemyTuning.devorador.puddleLife - age) / 0.95, 0, 1);
  return enemyTuning.devorador.radius * Math.min(opening, drying);
}

/** Squared distance from a point to the nearest point on a segment. */
export function segmentDistanceSq(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  x: number,
  z: number,
) {
  const dx = bx - ax,
    dz = bz - az;
  const lengthSq = dx * dx + dz * dz;
  const t =
    lengthSq > 0 ? clamp(((x - ax) * dx + (z - az) * dz) / lengthSq, 0, 1) : 0;
  return (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2;
}

export function dashTravel(attack: {
  x: number;
  z: number;
  dx: number;
  dz: number;
}, obstacles?: Obstacles) {
  const wall = C.arena - 0.5;
  const xEdge =
    attack.dx === 0
      ? Infinity
      : (Math.sign(attack.dx) * wall - attack.x) / attack.dx;
  const zEdge =
    attack.dz === 0
      ? Infinity
      : (Math.sign(attack.dz) * wall - attack.z) / attack.dz;
  const max = enemyTuning.tachon.speed * enemyTuning.tachon.duration;
  const stack = stackRayDistance(
    attack.x,
    attack.z,
    attack.dx,
    attack.dz,
    enemySpecs[Kind.tachon].radius,
    obstacles,
  );
  return Math.max(0, Math.min(xEdge, zEdge, max, stack));
}
