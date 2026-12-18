import pilgrim from "/assets/menu/codex/pilgrim.png?url";
import garden from "/assets/menu/codex/garden.png?url";
import manuscript from "/assets/menu/codex/manuscript.png?url";
import soundReference from "/assets/menu/codex/sound-reference.png?url";
import type { TitleScene } from "./title-rotation";

export const codexArtwork: Record<TitleScene, string> = { pilgrim, garden, manuscript };

export function soundEmblem() {
  return `<span class="codex-bell" aria-hidden="true"><img src="${soundReference}" alt="" draggable="false"></span>`;
}
