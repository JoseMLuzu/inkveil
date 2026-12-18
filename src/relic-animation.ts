import manifest from "./assets/relic-animations.json";
import { Relic } from "./relics";

export const relicAnimations = manifest.clips;
export const relicFrameRate = manifest.fps;
export const relicColumns = manifest.columnas;
export const relicCell = manifest.celdaPx;

// The freeze holds until the real blast, even when the illustration is shorter.
const witherImpact = 1.02;
export function relicAnimationAge(id: number, age: number, freezeSeconds = 1.5) {
  if (id !== Relic.Wither) return age;
  return age < freezeSeconds
    ? age * witherImpact / freezeSeconds
    : witherImpact + age - freezeSeconds;
}

export function relicAnimationDuration(id: number, freezeSeconds = 1.5) {
  return relicAnimations[id].duracionSegundos + (id === Relic.Wither ? freezeSeconds - witherImpact : 0);
}
