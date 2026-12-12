import type { CharacterId } from "./character-config";
import { activePassives, passiveSlots, type ActivePassiveId } from "./passive-config";
import { fusionIds, fusionLevel, fusionRecipes, type FusionId } from "./fusion-config";
import { W, P } from "./config";
import {
  inkWeapons,
  kusarigama,
  isInkWeapon,
  INK_MAX_LEVEL,
  type InkWeaponId,
} from "./ink-config";
export type WeaponId = "spark" | "orbit" | "cone" | InkWeaponId;
export const pilgrimStarter: InkWeaponId = "katana";
export type PassiveId = ActivePassiveId | "bounce" | "duration";
export type UpgradeId = WeaponId | PassiveId;
export interface Build {
  weapons: Partial<Record<WeaponId, number>>;
  passives: Partial<Record<PassiveId, number>>;
  evolved: WeaponId[];
  fusions?: FusionId[];
}
export interface Card {
  id: string;
  name: string;
  description: string;
  level: string;
  category: string;
  fusion?: FusionId;
}
const inkCard = (id: InkWeaponId) => ({
  name: inkWeapons[id].name,
  description: inkWeapons[id].levels[0].text,
  max: INK_MAX_LEVEL,
});
export const weapons: Record<
  WeaponId,
  {
    name: string;
    max: number;
    passive?: PassiveId;
    evolution?: string;
    description: string;
  }
> = {
  katana: inkCard("katana"),
  brush: inkCard("brush"),
  seal: inkCard("seal"),
  inkwell: inkCard("inkwell"),
  pistols: inkCard("pistols"),
  kusarigama: inkCard("kusarigama"),
  bow: inkCard("bow"),
  disc: inkCard("disc"),
  spark: {
    name: "Chispa",
    max: W.spark.max,
    passive: "bounce",
    evolution: "Cadena de fuego",
    description: "Proyectil dirigido: +7 daño y +1 rebote en nivel 5.",
  },
  orbit: {
    name: "Brasas orbitales",
    max: W.orbit.max,
    passive: "magnet",
    evolution: "Pequeño sol",
    description:
      "Una brasa adicional por nivel. Cada brasa causa 12 daño; intervalo 0,55 s por enemigo.",
  },
  cone: {
    name: "Llamarada",
    max: W.cone.max,
    passive: "duration",
    evolution: "Sendero de cenizas",
    description: "Cono frontal: +12 daño y +0,4 m de longitud por nivel.",
  },
};
export const passives = {
  ...Object.fromEntries(Object.entries(activePassives).map(([id, spec]) => [
    id, { name: spec.name, max: spec.values.length, description: spec.summary },
  ])) as Record<ActivePassiveId, { name: string; max: number; description: string }>,
  bounce: { name: "Rebote", max: P.max, description: "+1 rebote de Chispa por nivel." },
  duration: { name: "Duración del fuego", max: P.max, description: "Aumenta el daño de Llamarada y la duración de su rastro." },
};
export const isActivePassive = (id: string): id is ActivePassiveId => Object.hasOwn(activePassives, id);

function describePassive(id: PassiveId, level: number) {
  if (!isActivePassive(id) || id === "vitalInk") return passives[id].description;
  const spec = activePassives[id];
  const total = spec.values[level];
  const added = total - (spec.values[level - 1] ?? 0);
  const unit = spec.percent ? " %" : " de vida máxima";
  const display = (value: number) => Math.round(value * (spec.percent ? 100 : 1));
  const gain = spec.percent && level > 0 ? " puntos porcentuales" : unit;
  return `+${display(added)}${gain}${level ? ` · Total +${display(total)}${unit}` : ""}. ${spec.summary}`;
}

export const newBuild = (starter: WeaponId = pilgrimStarter): Build => ({
  weapons: { [starter]: 1 },
  passives: {},
  evolved: [],
});
export function weaponSlots(b: Build) {
  return Object.keys(b.weapons).length + (b.fusions?.length ?? 0);
}

export function fusionCards(b: Build): Card[] {
  return fusionIds.filter((id) => canFuse(b, id)).map((id) => {
    const recipe = fusionRecipes[id];
    return {
      id,
      fusion: id,
      name: recipe.name,
      level: recipe.pair.map((weapon) => weapons[weapon].name).join(" + "),
      description: recipe.description,
      category: "Fusión",
    };
  });
}

export function canFuse(b: Build, id: FusionId) {
  return !b.fusions?.includes(id) &&
    fusionRecipes[id].pair.every((weapon) => b.weapons[weapon] === fusionLevel);
}

export function fuse(b: Build, id: FusionId) {
  if (!canFuse(b, id)) return false;
  for (const weapon of fusionRecipes[id].pair) {
    delete b.weapons[weapon];
    b.evolved = b.evolved.filter((held) => held !== weapon);
  }
  (b.fusions ??= []).push(id);
  return true;
}
export function canEvolve(b: Build, w: WeaponId) {
  const passive = weapons[w].passive;
  return (
    !!passive &&
    b.weapons[w] === weapons[w].max &&
    (b.passives[passive] ?? 0) >= P.evolutionLevel &&
    !b.evolved.includes(w)
  );
}
// Compatibility follows the events each equipped weapon currently produces.
const timedFusions = new Set<FusionId>(["crossfire_script", "severed_verse", "final_decree", "forbidden_canvas", "living_mural", "plaguewheel"]);
function usefulPassive(b: Build, id: PassiveId, character: CharacterId) {
  switch (id) {
    case "bounce": return !!b.weapons.spark && !b.evolved.includes("spark");
    case "duration": return !!b.weapons.cone;
    case "knockback": return character === "peregrino";
    case "persistence": return !!(b.weapons.katana || b.weapons.brush || b.weapons.inkwell ||
      (b.weapons.seal ?? 0) >= 5 || b.fusions?.some((fusion) => timedFusions.has(fusion)));
    case "critical": return Object.entries(b.weapons).some(([weapon, level]) => weapon !== "brush" && level > 0) ||
      !!b.fusions?.length;
    default: return true;
  }
}

export function availableCards(
  b: Build,
  hp: number,
  maxHp: number,
  flame: number,
  character: CharacterId = "peregrino",
): Card[] {
  const cards: Card[] = [];
  for (const [id, w] of Object.entries(weapons) as [
    WeaponId,
    typeof weapons.spark,
  ][]) {
    const n = b.weapons[id] ?? 0;
    if (!n && !isInkWeapon(id)) continue;
    if (
      n < w.max &&
      !b.evolved.includes(id) &&
      (n > 0 || weaponSlots(b) < 3)
    )
      cards.push({
        id,
        name: w.name,
        description:
          (isInkWeapon(id)
            ? id === "kusarigama"
              ? kusarigamaDescription(n)
              : `${inkWeapons[id].levels[n].damage} de daño${id === "brush" ? " por pulso" : id === "pistols" ? " por bala" : id === "bow" ? " por flecha" : id === "disc" ? " por contacto" : ""}. ${inkWeapons[id].levels[n].text}`
            : n === 0
              ? `Adquiere esta arma. ${w.description}`
              : w.description) +
          (w.passive
            ? ` Evolución: ${w.name} 5 + ${passives[w.passive].name} 2.`
            : ""),
        level: `${n} → ${n + 1} / ${w.max}`,
        category: "Arma",
      });
    if (w.evolution && canEvolve(b, id))
      cards.push({
        id: "evolve:" + id,
        name: w.evolution,
        description:
          id === "spark"
            ? "La Chispa salta hasta 5 enemigos cercanos y gana +20 daño."
            : id === "orbit"
              ? "Reemplaza las órbitas por un anillo: 32 daño cada 0,55 s, atrae enemigos a 6 m y aumenta las hordas un 20%."
              : "Conserva Llamarada y deja fuego al caminar: 24 daño/s durante 3 s.",
        level: "EVOLUCIÓN",
        category: "Evolución",
      });
  }
  for (const [id, p] of Object.entries(passives) as [
    PassiveId,
    typeof passives.bounce,
  ][]) {
    const n = b.passives[id] ?? 0;
    if (usefulPassive(b, id, character) && n < p.max && (n > 0 || Object.keys(b.passives).length < passiveSlots))
      cards.push({
        id,
        name: p.name,
        description: describePassive(id, n),
        level: `${n} → ${n + 1} / ${p.max}`,
        category: "Pasiva",
      });
  }
  if (hp < maxHp)
    cards.push({
      id: "heal",
      name: "Savia del bosque",
      description: `Recupera ${Math.min(35, Math.ceil(maxHp - hp))} de vida.`,
      level: "CONSUMIBLE",
      category: "Restauración",
    });
  if (flame < 100)
    cards.push({
      id: "fuel",
      name: "Rescoldo antiguo",
      description: `Recupera ${Math.min(40, Math.ceil(100 - flame))} de llama.`,
      level: "CONSUMIBLE",
      category: "Restauración",
    });
  return cards;
}

function kusarigamaDescription(index: number) {
  const level = kusarigama.levels[index];
  const chain = level.chainDamage
    ? ` Cadena: ${level.chainDamage} de daño por contacto.`
    : "";
  return `${level.damage} de daño por filo. ${level.text}${chain}`;
}
export function chooseCards(
  b: Build,
  hp: number,
  maxHp: number,
  flame: number,
  rng = Math.random,
  character: CharacterId = "peregrino",
): Card[] {
  const pool = availableCards(b, hp, maxHp, flame, character);
  const out: Card[] = []; // Fisher–Yates parcial: tres ids distintos.
  while (pool.length && out.length < 3) {
    const i = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
    out.push(pool.splice(i, 1)[0]);
  }
  const fallback: Card[] = [
    {
      id: "heal",
      name: "Savia del bosque",
      description:
        hp < maxHp
          ? `Recupera ${Math.min(35, Math.ceil(maxHp - hp))} vida.`
          : "Aumenta tu vida máxima en 5 y recupera 5 vida.",
      level: "CONSUMIBLE",
      category: "Restauración",
    },
    {
      id: "fuel",
      name: "Rescoldo antiguo",
      description: "Recupera hasta 40 de llama.",
      level: "CONSUMIBLE",
      category: "Restauración",
    },
    {
      id: "growth",
      name: "Raíces profundas",
      description: "Aumenta tu vida máxima en 5 y recupera 5 vida.",
      level: "CONSUMIBLE",
      category: "Restauración",
    },
  ];
  for (const c of fallback)
    if (
      out.length < 3 &&
      !out.some((o) => o.id === c.id) &&
      (c.id !== "fuel" || flame < 100)
    )
      out.push(c);
  if (out.length < 3)
    out.push({
      id: "growth2",
      name: "Corteza viva",
      description: "Aumenta tu vida máxima en 8 y recupera 8 vida.",
      level: "CONSUMIBLE",
      category: "Restauración",
    });
  return out;
}
export function applyUpgrade(b: Build, id: string, character: CharacterId = "peregrino") {
  if (id.startsWith("evolve:")) {
    const w = id.slice(7) as WeaponId;
    if (w in weapons && canEvolve(b, w)) {
      b.evolved.push(w);
      return true;
    }
    return false;
  }
  if (id in weapons) {
    const w = id as WeaponId,
      n = b.weapons[w] ?? 0;
    if (
      n >= weapons[w].max ||
      b.evolved.includes(w) ||
      (!n && (!isInkWeapon(w) || weaponSlots(b) >= 3))
    )
      return false;
    b.weapons[w] = n + 1;
    return true;
  }
  if (id in passives) {
    const p = id as PassiveId,
      n = b.passives[p] ?? 0;
    if (!usefulPassive(b, p, character) || n >= passives[p].max || (!n && Object.keys(b.passives).length >= passiveSlots))
      return false;
    b.passives[p] = n + 1;
    return true;
  }
  return ["heal", "fuel", "growth", "growth2"].includes(id);
}
export const xpNeeded = (level: number) => 12 + level * 7;
