import type { Enemy } from "./types";
import catalog from "./assets/garden-enemies.json";
import { playerRadius } from "./character-config";
import { C } from "./config";

export const garden = catalog.criaturas;
export const firstGardenKind = 6;
export const GardenKind = { blot: 6, runner: 7, graft: 8, vine: 9, bud: 10, scarecrow: 11 };
export function gardenRooted(enemy: Enemy) {
  return enemy.kind === GardenKind.bud || (enemy.kind === GardenKind.scarecrow && !enemy.phase);
}
export const gardenEntry = (kind: number) => garden[kind - firstGardenKind];
const diameter = 2 * playerRadius;
export const gardenRules = {
  hitPadding: playerRadius + 0.07,
  needleRadius: 0.46,
  protection: 0.6,
  maxBuds: 2,
  trailCap: 32,
  trailWidth: 0.42,
  slow: 0.25,
  thornDamage: 5,
  thornInterval: 1,
  thornLife: 2,
  vineLife: 2.5,
  needleLife: 2,
  needleSpeed: 1.3 * C.speed,
  spread: [-Math.PI / 9, 0, Math.PI / 9],
  standOff: 5 * diameter,
  chase: 1.25,
  rest: 1.2,
  reach: [0.5, 5, 0, 4, 0, 4].map((n) => n * diameter),
  trigger: [1.13, 5.4, 9, 4.2, Infinity, 5 * diameter],
  weights: [0, 0.21, 0.16, 0.14, 0.065, 0.095],
  radius: [0.49, 0.52, 0.54, 0.62, 0.69, 0.65],
};
export const gardenSpecs = garden.map((s, i) => ({
  hp: s.vida,
  speed: s.velocidad * C.speed,
  radius: gardenRules.radius[i],
  contact: 0,
}));
