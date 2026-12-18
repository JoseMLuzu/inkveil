import catalog from "./assets/relics.json";
import type { Build, Card } from "./progression";

// Stable IDs match the supplied catalog, including its recipe references.
export const Relic = {
  Inkwell: 0,
  Quill: 1,
  Scroll: 2,
  Mirror: 3,
  Candle: 4,
  Clock: 5,
  Eye: 6,
  Seal: 7,
  Mask: 8,
  Thread: 9,
  Heart: 10,
  Thorns: 11,
  Pact: 12,
  Author: 13,
  Wither: 14,
  Price: 15,
  Dance: 16,
  Martyr: 17,
} as const;

export const inkwellHealing = 2;
export const relics = catalog.reliquias;
export const relicSlots = 4,
  legendaryLimit = 2;
// Temporary playtest threshold. Set to 3 for the original balance.
export const relicFusionRank = 1;
export const relicFusionLabel = "I".repeat(relicFusionRank);
export const recipes = relics.filter((r) => r.receta);
export const relicRequirements = recipes.map(
  (r) => r.receta!.map((id) => relics[id].nombre).join(" + ") + " → " + r.nombre,
);
export function rank(b: Build, id: number) {
  return b.relics?.[id] ?? 0;
}
export function value(b: Build, id: number) {
  return relics[id].valores[rank(b, id) - 1] ?? 0;
}

export function canCollect(b: Build, id: number) {
  const item = relics[id];
  return (
    !!item &&
    !item.receta &&
    rank(b, id) < item.niveles.length &&
    (rank(b, id) > 0 || Object.keys(b.relics ?? {}).length < relicSlots) &&
    !recipes.some((r) => rank(b, r.id) && r.receta!.includes(id))
  );
}

export function collect(b: Build, id: number) {
  if (!canCollect(b, id)) return false;
  (b.relics ??= {})[id] = rank(b, id) + 1;
  return true;
}

export function canCombine(b: Build, id: number) {
  return (
    !!relics[id]?.receta?.every((part) => rank(b, part) >= relicFusionRank) &&
    !rank(b, id) &&
    recipes.filter((r) => rank(b, r.id)).length < legendaryLimit
  );
}

export function combine(b: Build, id: number) {
  if (!canCombine(b, id)) return false;
  for (const part of relics[id].receta!) delete b.relics![part];
  b.relics![id] = 1;
  return true;
}

// During rank-I playtests, reserve a choice for the missing half of a recipe.
export function guideRelicOffers(b: Build, pool: Card[], rng: () => number): Card | undefined {
  if (relicFusionRank !== 1 || recipes.filter(r => rank(b, r.id)).length >= legendaryLimit) return;
  const owned = Object.keys(b.relics ?? {}).length;
  const fresh = pool.filter(c => c.relic !== undefined && !rank(b, c.relic));
  const pairs = fresh.filter(c => c.completes);
  if (pairs.length && owned === relicSlots - 1 && !recipes.some(r => canCombine(b, r.id))) {
    // Keep the last slot from locking every recipe out of the run.
    for (let i = pool.length - 1; i >= 0; i--)
      if (fresh.includes(pool[i]) && !pool[i].completes) pool.splice(i, 1);
  }
  const choices = pairs.length ? pairs : !recipes.some(r => canCombine(b, r.id)) ? fresh : [];
  if (!choices.length) return;
  const card = choices[Math.min(choices.length - 1, Math.floor(rng() * choices.length))];
  pool.splice(pool.indexOf(card), 1);
  return card;
}

export function relicCards(b: Build, fusion = false): Card[] {
  return relics
    .filter((r) => (fusion ? canCombine(b, r.id) : canCollect(b, r.id)))
    .map((r) => {
      const n = rank(b, r.id);
      const completes = !fusion && n + 1 === relicFusionRank &&
        recipes.filter(item => rank(b, item.id)).length < legendaryLimit
        ? recipes.find(item => item.receta!.includes(r.id) &&
            item.receta!.every(part => part === r.id || rank(b, part) >= relicFusionRank))
        : undefined;
      return {
        id: "relic:" + r.id,
        relic: r.id,
        completes: completes?.nombre,
        name: r.nombre,
        description: r.niveles[n].descripcion,
        category: fusion ? "Legendaria" : "Reliquia",
        level: fusion ? "Fusión gratuita" : n + " → " + (n + 1) + " / 3",
      };
    });
}
