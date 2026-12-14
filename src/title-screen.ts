import { shopButton } from "./legacy-shop";
import { chapters, roster } from "./book-selector";

const symbols = {
  chapter: "M6 3L21 12 6 21Z",
  characters: "M8 11L4 10 12 3 20 10 16 11 M8 11Q12 20 16 11Z M3 21Q12 13 21 21",
  archive: "M12 7Q7 4 2 5V18Q7 17 12 20Q17 17 22 18V5Q17 4 12 7V20",
  options: "M3 6H7M11 6H21M3 12H14M18 12H21M3 18H7M11 18H21 M7 4H11V8H7Z M14 10H18V14H14Z M7 16H11V20H7Z",
};
const labels = { chapter: "Jugar", characters: "Personajes", archive: "Archivo", options: "Opciones" };

export function titleScreen(hero: typeof roster[number], sound: boolean, balance: number) {
  const buttons = (Object.keys(labels) as (keyof typeof labels)[]).map(key =>
    `<button type="button" class="title-action ${key === "chapter" ? "book-open-story" : ""}" data-page="${key}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${symbols[key]}"/></svg>
      ${labels[key]}<span aria-hidden="true">›</span>
    </button>`).join("");
  return `<main class="book-home">
    <img class="title-land" src="${chapters.jardin_de_tinta.art}" alt="" draggable="false">
    <div class="title-hero" aria-hidden="true">
      <img src="${hero.art}" alt="" draggable="false" fetchpriority="high">
      ${Array.from({ length: 9 }, (_, i) => `<i style="--i:${i}"></i>`).join("")}
    </div>
    <section class="title-stack">
      <h1>Inkveil</h1>
      <nav aria-label="Menú principal">${buttons}</nav>
    </section>
    <div class="title-cycle" aria-label="Personaje inicial" role="group">
      <button type="button" data-cycle="-1" aria-label="Personaje anterior">‹</button>
      <strong aria-live="polite">${hero.name}</strong>
      <button type="button" data-cycle="1" aria-label="Personaje siguiente">›</button>
    </div>
    ${shopButton(balance)}
    <button class="title-sound" type="button" data-setting="sound" aria-label="Sonido" aria-pressed="${sound}">
      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 9H7L12 5V19L7 15H3Z"/><path d="${sound ? "M16 9Q19 12 16 15M19 6Q25 12 19 18" : "M16 10L21 15M21 10L16 15"}"/></svg>
    </button>
  </main>`;
}
