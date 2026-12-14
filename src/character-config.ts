import { C } from "./config";
import { pilgrimStarter } from "./progression";
import type { InkWeaponId } from "./ink-config";

// Initial character balance. Distances are in arena units and timings in seconds.
export const playerRadius = 0.32;
export const dashTuning = { distance: 3, duration: 0.17, cooldown: 1.4, afterimage: 0.28 };
// Each collected droplet grants charge. Its value tapers as late-game hordes grow.
export const ultimateHitCueCap = 4;
export const ultimateCharge = { max: 100, initial: 30, perDrop: 1.24, minimumPerDrop: .46, taperSeconds: 205 };
export function ultimateDropCharge(time: number) {
  return Math.max(ultimateCharge.minimumPerDrop, ultimateCharge.perDrop / (1 + time / ultimateCharge.taperSeconds));
}
export const tachaduraTuning = {
  prepare: 0.25,
  travel: 0.25,
  angles: [0, 2.43, -0.15],
  distanceScale: 1.65,
  width: playerRadius * 2 * 1.32,
  referenceDamage: 38,
  passMultiplier: 1,
  closingMultiplier: 3,
  closingDelay: 0.30,
  bleedDuration: 3,
  residue: 0.60,
  shake: 0.12,
};
export const tachaduraTravelEnd = tachaduraTuning.prepare + tachaduraTuning.travel * tachaduraTuning.angles.length;
export const tachaduraImpact = tachaduraTravelEnd + tachaduraTuning.closingDelay;
export const narrativeTuning = {
  prepare: 0.35,
  writeAt: 0.65,
  lines: [1.15, 1.65, 2.15],
  dropAt: 2.15,
  impactAt: 2.45,
  finishAt: 3.10,
  width: 8 * playerRadius * 2,
  depth: 5 * playerRadius * 2,
  referenceDamage: 45,
  lineMultiplier: 0.6,
  finalMultiplier: 3,
  push: 0.83,
  enemySpeed: 0.35,
  bossSpeed: 0.8,
  enemySpeedFloor: 0.3,
  bossSpeedFloor: 0.8,
  shake: 0.14,
};
export const routeTuning = {
  horizon: .35, horizonDistance: 12,
  marks: 6, spacing: 1.45, memory: 5, reach: 16,
  draw: .48, interval: .105, flight: .44, fade: .48, damage: 44, width: .35,
};
export const specialKey = { code: "Space", label: "Espacio" };

interface CharacterDefinition {
  name: string;
  health: number;
  movement: number;
  weaponDamage: number;
  attackSpeed: number;
  starter: InkWeaponId;
  special: { name: string; description: string } &
    ({ type: "ink"; cost: number; cooldown: number } | { type: "ultimate" });
}

export const characters = {
  peregrino: {
    name: "El Peregrino", health: C.health, movement: 1, weaponDamage: 1, attackSpeed: 1,
    starter: pilgrimStarter,
    special: {
      type: "ink", name: "Página en blanco", cost: C.burstCost, cooldown: C.burstCooldown,
      description: "Una onda empuja a los enemigos y borra sus disparos. Úsala para abrirte paso cuando te rodeen.",
    },
  },
  el_borrado: {
    name: "El Borrado", health: 75, movement: 1.1, weaponDamage: 1, attackSpeed: 1,
    starter: "disc",
    special: {
      type: "ultimate", name: "Tachadura absoluta",
      description: "Cruza la horda en tres pasadas. Las cicatrices estallan a la vez y dejan sangrado.",
    },
  },
  el_cartografo: {
    name: "El Cartógrafo", health: 80, movement: 1.05, weaponDamage: 1, attackSpeed: 1,
    starter: "bow",
    special: {
      type: "ultimate", name: "Ruta de regreso",
      description: "Deja hasta seis marcas al moverte. Cada marca lanza una flecha perforante al enemigo con más vida.",
    },
  },
  la_cronista: {
    name: "La Cronista", health: 90, movement: 1, weaponDamage: 1, attackSpeed: 1,
    starter: "brush",
    special: {
      type: "ultimate", name: "Última palabra",
      description: "Escribe tres golpes dentro de un manuscrito que frena a la horda. Una gota de tinta dicta la sentencia final.",
    },
  },
} as const satisfies Record<string, CharacterDefinition>;

export type CharacterId = keyof typeof characters;

export function isCharacterId(id: string): id is CharacterId {
  return Object.hasOwn(characters, id);
}
