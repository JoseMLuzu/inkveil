import { shopButton } from "./legacy-shop";
import pilgrim from "/assets/menu/covers/pilgrim.png?url";
import garden from "/assets/menu/covers/garden.png?url";
import manuscript from "/assets/menu/covers/manuscript.png?url";
import type { TitleScene } from "./title-rotation";

export const titleArtwork: Record<TitleScene, string> = { pilgrim, garden, manuscript };
const labels = { chapter: "Jugar", characters: "Personajes", archive: "Archivo", options: "Opciones" };

export function titleScreen(scene: TitleScene, sound: boolean, balance: number) {
  const buttons = (Object.keys(labels) as (keyof typeof labels)[]).map(key =>
    `<button type="button" class="title-action ${key === "chapter" ? "book-open-story" : ""}" data-page="${key}"${key === "chapter" ? " data-title-selected" : ""}>
      <span class="title-drop" aria-hidden="true"></span><span class="title-label">${labels[key]}</span>
      <svg class="title-flourish" aria-hidden="true" viewBox="0 0 96 12"><path d="M0 5L65 5 73 3 69 6 73 9 65 7 0 6ZM74 6L80 1 86 6 80 11ZM87 6L91 4 96 6 91 8Z"/></svg>
    </button>`).join("");
  return `<main class="book-home" data-title-scene="${scene}" style="--title-background:url('${titleArtwork[scene]}')">
    <div class="title-art" aria-hidden="true">
      <img class="title-land" src="${titleArtwork[scene]}" alt="" draggable="false" fetchpriority="high">
    </div>
    <section class="title-stack">
      <h1 class="title-wordmark">
        <span class="hud-sr">Inkveil</span>
        <img src="${pilgrim}" alt="" draggable="false" aria-hidden="true">
      </h1>
      <nav aria-label="Menú principal">${buttons}</nav>
    </section>
    <div class="title-controls" aria-label="Flechas para seleccionar, Enter para confirmar">
      <span><kbd>↑</kbd> <kbd>↓</kbd> Elegir</span><span><kbd>Enter</kbd> Confirmar</span>
    </div>
    ${shopButton(balance)}
    <button class="title-sound" type="button" data-setting="sound" aria-label="Sonido" aria-pressed="${sound}">
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 9H7L12 5V19L7 15H3Z"/><path class="sound-on" d="M16 9Q19 12 16 15M19 6Q25 12 19 18"/><path class="sound-off" d="M16 10L21 15M21 10L16 15"/></svg>
    </button>
  </main>`;
}
