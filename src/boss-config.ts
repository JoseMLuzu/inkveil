import { AI } from "./config";

export const techniques = [
  { name: "Puntada mortal", duration: 2.3, hit: 1, damage: 20, cooldown: 5 },
  { name: "Cierre de capítulo", duration: 3.4, hit: 1.5, damage: 28, cooldown: 10 },
  { name: "Hojas sueltas", duration: 2.7, hit: 0.8, damage: 6, cooldown: 14 },
  { name: "Vals de pétalos", duration: 4.9, hit: 0.8, damage: 10, cooldown: 7 },
  { name: "Paso florecido", duration: 4.6, hit: 0.6, damage: 18, cooldown: 9 },
  { name: "Jardín de espinas", duration: 4.8, hit: 1.3, damage: 14, cooldown: 12 },
] as const;

export const bossRules = {
  secondPhase: 0.5,
  recovery: 1.9,
  protection: 0.6,
  resumeWalk: [1.88, 2.25, 1.75, 2.6, 2.94, 1.9],
  threadLength: 21,
  threadRadius: 0.65,
  safeHalfWidth: 2.4,
  pageCap: 8,
  pageHp: 120,
  land: 1.45,
  petalLife: 3,
  petalSpeed: 5.3,
  waveGap: 0.55,
  petals: 8,
  petalWaves: 3,
  petalTurn: 0.24,
  jump: 0.44,
  stepGap: 0.7,
  bloom: 1.2,
  flowerRadius: 2.2,
  thornRadius: 0.55,
  thornEnd: 4.3,
  thornGap: 1,
  arcSpan: 3.3,
};

// Both the shot simulation and the ink marks use the exact same bearings.
export function volleySize(pattern: number) {
  return pattern % 2 === 0 ? AI.bossRingCount : 5;
}

export function volleyAngle(pattern: number, bearing: number, index: number) {
  return pattern % 2 === 0
    ? (index * Math.PI * 2) / AI.bossRingCount + pattern * .2
    : bearing + (index - 2) * .17;
}
