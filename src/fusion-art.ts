import crossfire from "/assets/weapons/fusiones/crossfire_script.png?url";
import severed from "/assets/weapons/fusiones/severed_verse.png?url";
import split from "/assets/weapons/fusiones/split_sentence.png?url";
import decree from "/assets/weapons/fusiones/final_decree.png?url";
import forbidden from "/assets/weapons/fusiones/forbidden_canvas.png?url";
import mural from "/assets/weapons/fusiones/living_mural.png?url";
import plague from "/assets/weapons/fusiones/plaguewheel.png?url";
import endless from "/assets/weapons/fusiones/endless_margin.png?url";
import type { FusionId } from "./fusion-config";

export const fusionArt: Record<FusionId, string> = {
  crossfire_script: crossfire, severed_verse: severed, split_sentence: split,
  final_decree: decree, forbidden_canvas: forbidden, living_mural: mural,
  plaguewheel: plague, endless_margin: endless,
};

export function fusionPortrait(id: FusionId) {
  return `<span class="weapon-portrait atlas-frame" aria-hidden="true"><img src="${fusionArt[id]}" alt="" decoding="async" draggable="false"></span>`;
}
