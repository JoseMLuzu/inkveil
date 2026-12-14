const stat = (name: string, values: readonly number[], summary: string, percent = true) =>
  ({ name, values, summary, percent });

export const activePassives = {
  magnet: stat("Atracción", [.20, .40, .60], "Amplía el radio de recogida de experiencia y sellos de tinta."),
  haste: stat("Velocidad de ataque", [.08, .16, .24], "Reduce el intervalo entre ataques. Hace girar más rápido la kusarigama."),
  range: stat("Trazo amplio", [.10, .20, .30], "Amplía las zonas compatibles de armas y definitivas."),
  vitality: stat("Vitalidad", [20, 40, 60], "Aumenta la vida máxima y recupera la vida añadida.", false),
  vitalInk: stat("Tinta vital", [20], "Recupera 1 de vida por cada 20 eliminaciones.", false),
  damage: stat("Tinta concentrada", [.08, .16, .24], "Aumenta el daño de armas y sus efectos."),
  movement: stat("Paso ligero", [.05, .10, .15], "Aumenta la velocidad de movimiento."),
  persistence: stat("Tinta persistente", [.10, .20, .30], "Prolonga los estados compatibles de armas y fusiones."),
  knockback: stat("Impacto pesado", [.15, .30, .45], "Aumenta el empuje de Página en blanco."),
  critical: stat("Trazo certero", [.05, .10, .15], "Los impactos directos pueden infligir 150 % de daño."),
};

export type ActivePassiveId = keyof typeof activePassives;
export type PassiveLevels = Partial<Record<ActivePassiveId, number>>;
export const passiveSlots = 4;
export const criticalMultiplier = 1.5;

export const passiveValue = (levels: PassiveLevels, id: ActivePassiveId) =>
  activePassives[id].values[(levels[id] ?? 0) - 1] ?? 0;

export const attackIntervalScale = (levels: PassiveLevels) => 1 - passiveValue(levels, "haste");
