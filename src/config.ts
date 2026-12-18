export const C = {
  step: 1 / 60,
  arena: 23,
  speed: 6,
  health: 100,
  enemyCap: 180,
  shotCap: 240,
  pickupCap: 320,
  effectsCap: 160,
  duration: 480,
  bossAt: 60, // Temporary boss playtest. Restore 420 for normal runs.
  sparkDamage: 18,
  sparkInterval: 0.65,
  sparkRange: 12,
  burstCooldown: 7,
  burstDamage: 65,
  burstRadius: 7,
  burstPush: 1.2,
  burstElitePushRatio: 0.35,
  // Preserve opening combat values independently of permanent currency.
  basePower: 1.2125,
  hordeAttraction: 1.4,
};
export const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));
export const dist = (
  a: { x: number; z: number },
  b: { x: number; z: number },
) => Math.hypot(a.x - b.x, a.z - b.z);
// Balance values use meters, seconds, and resource points.
export const W = {
  spark: {
    max: 5,
    damage: C.sparkDamage,
    levelDamage: 7,
    interval: C.sparkInterval,
    range: C.sparkRange,
    speed: 18,
    evolutionDamage: 20,
    chainJumps: 5,
    bounceRange: 4,
  },
  orbit: {
    max: 5,
    damage: 12,
    interval: 0.55,
    radius: 2.5,
    contactRadius: 0.7,
    sunDamage: 32,
    sunRadius: 4,
    pullRadius: 6,
    pullSpeed: 1.1,
    hordeMultiplier: 1.2,
  },
  cone: {
    max: 5,
    damage: 28,
    levelDamage: 12,
    interval: 1.7,
    range: 5,
    levelRange: 0.4,
    halfAngle: 0.65,
    trailDamage: 24,
    trailDuration: 3,
    trailInterval: 0.22,
  },
};
export const P = {
  max: 3,
  evolutionLevel: 2,
  magnet: 1.2,
  range: 0.15,
  haste: 0.15,
  durationDamage: 0.25,
  durationTime: 0.3,
  vitality: 20,
};
export const AI = {
  eaterRange: 8,
  bossAbsorption: 1.65,
  bossDrawing: 2.6,
  bossContactGrace: .85,
  bossStride: {
    archivo_olvidado: { pace: 1.85, radius: 3.6, lateral: .54 },
    teatro_marionetas: { pace: 2.15, radius: 4.4, lateral: 1.45 },
    jardin_de_tinta: { pace: 2.35, radius: 5.1, lateral: 1.25 },
  },
  bossCooldown: 3.8,
  bossWarning: 1.1,
  bossRingCount: 16,
  bossRingSpeed: 4,
  bossFanSpeed: 6,
  spawnMinDistance: 14,
  spawnBaseDistance: 16,
  hpGrowthTime: 650,
  speedGrowthTime: 1800,
};
