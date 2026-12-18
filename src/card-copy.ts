import { inkWeapons } from "./ink-config";
import { fusionRecipes } from "./fusion-config";
import { relics } from "./relics";
import type { Card } from "./progression";

const numerals = ["", "I", "II", "III", "IV", "V"];

// The complete catalog description remains available to assistive technology.
function relicCopy(id: number, rank: number) {
  const v = String(relics[id].valores[rank - 1]).replace(".", ",");
  switch (id) {
    case 0: return [`${v} % al derrotar`, "Recuperas 2 de vida. Máximo una vez por segundo."];
    case 1: return [`${v} % de sangrado`, "Al asestar un crítico, durante 3 s."];
    case 2: return [`${v} % de repetición`, "Repite el ataque tras 0,25 s al 50 % de daño."];
    case 3: return [`Sombra cada ${v} s`, "Copia tu siguiente ataque al 50 % de daño."];
    case 4: return [`${v} % de ralentización`, "Enemigos cercanos"];
    case 5: return [`Cada ${v} s`, "Inmoviliza 1 s a enemigos normales cercanos."];
    case 6: return [`+${v} % de daño`, "Contra enemigos con menos del 35 % de vida."];
    case 7: return [`+${v} % de sellos`, "Durante esta partida"];
    case 8: return [`Señuelo de ${v} s`, "Al esquivar, atraes a enemigos normales al señuelo."];
    case 9: return [`${v} % de daño extra`, "Dos enemigos cercanos reciben esa parte del golpe directo."];
    case 10: return [`${v} de escudo`, "Se repone cada 15 s. No se acumula."];
    case 11: return [`Devuelve el ${v} %`, "Del daño que te quita vida"];
    case 12: return [`Cura ${v} al derrotar`, "a un enemigo sangrante. Los críticos causan sangrado."];
    case 13: return [`Eco al ${v} % de daño`, "Tu doble repite cada ataque tras 0,3 s."];
    case 14: return [`Cada ${v} s`, "Congela 1,5 s y estalla por 60 de daño. Aura del 28 %."];
    case 15: return [`Ejecución bajo el ${v} %`, "+50 % de sellos y 1 extra por ejecución normal. Máx. 10/min."];
    case 16: return [`Vincula hasta ${v}`, "Señuelo de 2,2 s. Reparte el 25 % del daño directo."];
    case 17: return [`${v} de daño en área`, "Al romperse el escudo de 20 que recuperas cada 15 s."];
  }
}

export function cardCopy(card: Card) {
  const match = /^(\d+) → (\d+) \/ (\d+)$/.exec(card.level);
  const from = Number(match?.[1] ?? 0);
  const to = from + 1;
  const level = match ? from ? `${numerals[from]} → ${numerals[to]}` : "Nivel I" : card.level;
  if (card.fusion) return ["", fusionRecipes[card.fusion].damage + " de daño base", card.description];
  if (card.relic !== undefined) {
    const copy = relicCopy(card.relic, to);
    if (copy) return [relics[card.relic].receta ? "" : level, ...copy];
  }
  if (card.id === "katana" && from) {
    const levels = inkWeapons.katana.levels;
    const old = levels[from - 1], next = levels[from];
    const extra = ["", "", " · Arco amplio", " · Menor pausa", " · Detona el sangrado"][from];
    return [level, `${old.cuts} → ${next.cuts} cortes`, `+${next.damage - old.damage} de daño por corte${extra}`];
  }
  const effect = /^(\d+ de daño[^.]*|\+[^.;]+|Recupera [^.]+)[.;]\s*/.exec(card.description);
  return [level, effect?.[1] ?? "", effect ? card.description.slice(effect[0].length) : card.description];
}
