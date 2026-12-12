import manifest from "./assets/specials.json";
import { narrativeTuning, tachaduraImpact, tachaduraTravelEnd, tachaduraTuning } from "./character-config";
import { clamp } from "./config";

export type SpecialClip = keyof typeof manifest.clips;

export function specialTile(clip: SpecialClip, index: number, width: number, height: number, mirror = false) {
  const { sourceRect: rect, anchor } = manifest.clips[clip][index];
  const ratio = manifest.atlasCell / manifest.sourceCell;
  const u = (rect.x * ratio + 0.5) / width;
  const v = 1 - ((rect.y + rect.height) * ratio - 0.5) / height;
  const span = (rect.width * ratio - 1) / width;
  return {
    u: mirror ? u + span : u,
    v,
    width: mirror ? -span : span,
    height: (rect.height * ratio - 1) / height,
    anchorX: mirror ? 1 - anchor.x : anchor.x,
    anchorY: anchor.y,
  };
}

export function tachaduraPose(age: number, reduced: boolean) {
  const { prepare, travel, residue } = tachaduraTuning;
  const leg = Math.floor((age - prepare) / travel);
  const smear = age >= prepare && age < tachaduraTravelEnd;
  const recover = age - tachaduraTravelEnd;
  const body = age < 0 ? -1 : age < prepare ? (age < .11 && !reduced ? 0 : 1) :
    smear ? 2 : recover < .09 ? 3 : recover < .17 ? 4 : -1;
  const bodyAlpha = body < 0 ? 0 : age < prepare ? clamp(age / .045, 0, 1) :
    smear ? 1 : 1 - clamp((recover - .04) / .13, 0, 1);
  const tension = clamp((age - tachaduraTravelEnd) / (tachaduraImpact - tachaduraTravelEnd), 0, 1);
  const burst = age - tachaduraImpact;
  const fade = burst < 0 ? 1 : clamp(1 - burst / residue, 0, 1);
  return { leg, body, bodyAlpha, smear, tension, burst, fade };
}

export function narrativePose(age: number, reduced: boolean) {
  const { prepare, writeAt, impactAt, finishAt } = narrativeTuning;
  const body = age < 0 ? -1 : age < .12 && !reduced ? 0 :
    age < .24 ? 1 : age < prepare ? 2 : age < .49 ? 3 : age < writeAt ? 4 :
    age < writeAt + .16 ? 5 : -1;
  const bodyAlpha = body < 0 ? 0 : clamp(age / .045, 0, 1) *
    (1 - clamp((age - writeAt) / .16, 0, 1));
  const impact = age - impactAt;
  const fade = impact < 0 ? 1 : clamp(1 - impact / (finishAt - impactAt), 0, 1);
  const effect = age < 0 || fade === 0 ? -1 :
    age < prepare ? 0 : age < writeAt ? 1 :
    impact < 0 ? 2 + (reduced ? 0 : Math.floor((age - writeAt) / .32) % 2) :
    impact < .27 ? 4 : 5;
  return { body, bodyAlpha, effect, impact, fade };
}
