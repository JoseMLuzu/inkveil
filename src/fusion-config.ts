import type { InkWeaponId } from "./ink-config";

type FusionRecipe = {
  name: string;
  pair: readonly [InkWeaponId, InkWeaponId];
  description: string;
  damage: number;
  cooldown: number;
  reach: number;
  motion: "guns" | "blades" | "bow" | "stamp" | "brush" | "rings";
};

export const fusionLevel = 5;
export const manuscriptSource = "El Recorte deja el Manuscrito de fusión en el Archivo y el Espantapájaros en el Jardín.";
export const fusionRequirements = `Equipa las dos armas de una receta al nivel ${fusionLevel} y recoge un manuscrito. ${manuscriptSource}`;
export const fusionImpactAt = 0.55;
export const fusionAnimationDuration = 1.3;

// Initial balance. Ranges use meters, timings use seconds, and damage excludes passive and ink bonuses.
export const fusionRecipes = {
  crossfire_script: { name: "Escritura cruzada", pair: ["katana", "pistols"], description: "Dos cortes cruzados desgarran a los enemigos y les aplican sangrado.", damage: 118, cooldown: 2.1, reach: 9, motion: "guns" },
  severed_verse: { name: "Verso cercenado", pair: ["katana", "kusarigama"], description: "Dos hojas barren ambos lados del Peregrino y abren heridas de tinta.", damage: 135, cooldown: 2.25, reach: 6, motion: "blades" },
  split_sentence: { name: "Sentencia partida", pair: ["pistols", "bow"], description: "Dos tiros se cruzan y el cruce lanza ocho flechas radiales.", damage: 92, cooldown: 2.45, reach: 12, motion: "bow" },
  final_decree: { name: "Decreto final", pair: ["bow", "seal"], description: "Tres sellos caen en línea. Los supervivientes reciben Condena.", damage: 98, cooldown: 2.65, reach: 12, motion: "bow" },
  forbidden_canvas: { name: "Lienzo prohibido", pair: ["seal", "brush"], description: "Estampa una zona amplia y deja tinta que ralentiza y quema.", damage: 152, cooldown: 2.95, reach: 9, motion: "stamp" },
  living_mural: { name: "Mural viviente", pair: ["brush", "inkwell"], description: "Tres pinceladas persistentes contagian a los enemigos que alcanzan.", damage: 81, cooldown: 2.3, reach: 9, motion: "brush" },
  plaguewheel: { name: "Rueda de peste", pair: ["inkwell", "disc"], description: "Un remolino de tinta contagia a los enemigos y remata con una corona expansiva.", damage: 101, cooldown: 2.55, reach: 7, motion: "rings" },
  endless_margin: { name: "Margen infinito", pair: ["disc", "kusarigama"], description: "Dos anillos dentados barren primero lejos y después cerca del Peregrino.", damage: 126, cooldown: 2.3, reach: 7, motion: "rings" },
} as const satisfies Record<string, FusionRecipe>;

export type FusionId = keyof typeof fusionRecipes;
export const fusionIds = Object.keys(fusionRecipes) as FusionId[];
export const fusionTuning = {
  echoAt: 0.78,
  stampInterval: 0.16,
  infectionDamage: 24,
  infectionRadius: 5.5,
  paintDuration: 2.6,
  paintDamageRatio: 0.25,
  paintSlow: 0.35,
};
