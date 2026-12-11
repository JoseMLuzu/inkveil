import book from "/assets/menu/selector/book.jpg?url";
import archive from "/assets/menu/selector/archive.jpg?url";
import special from "/assets/menu/selector/special.jpg?url";
import pilgrim from "/assets/menu/selector/pilgrim.png?url";
import pilgrimPortrait from "/assets/menu/selector/peregrino.png?url";
import chroniclerPortrait from "/assets/menu/selector/cronista.png?url";
import erasedPortrait from "/assets/menu/selector/borrado.png?url";
import lockedOne from "/assets/menu/selector/bloqueado_1.png?url";
import lockedTwo from "/assets/menu/selector/bloqueado_2.png?url";
import lockedThree from "/assets/menu/selector/bloqueado_3.png?url";
import { C } from "./config";
import { pilgrimStarter, weapons } from "./progression";

type Character = {
  id: string;
  name: string;
  portrait: string;
  status: "playable" | "concept" | "locked";
  art?: string;
};

export const archiveScenario = {
  id: "archivo_olvidado",
  name: "El Archivo Olvidado",
  chapter: "Capítulo I",
  title: "Hasta el amanecer",
  boss: "Devorador del Alba",
  art: archive,
} as const;

export const roster: readonly Character[] = [
  { id: "peregrino", name: "El Peregrino", portrait: pilgrimPortrait, art: pilgrim, status: "playable" },
  { id: "cronista", name: "La Cronista", portrait: chroniclerPortrait, status: "concept" },
  { id: "borrado", name: "El Borrado", portrait: erasedPortrait, status: "concept" },
  { id: "bloqueado_1", name: "Por descubrir", portrait: lockedOne, status: "locked" },
  { id: "bloqueado_2", name: "Por descubrir", portrait: lockedTwo, status: "locked" },
  { id: "bloqueado_3", name: "Por descubrir", portrait: lockedThree, status: "locked" },
];

export const rosterPageSize = 6;
export const rosterPageCount = () => Math.ceil(roster.length / rosterPageSize);

export function scenarioSelection() {
  const scenario = archiveScenario;
  return [
    `<section class="selector-page selector-scenario-art" aria-label="${scenario.chapter}">
      <p class="selector-chapter">${scenario.chapter}</p>
      <img src="${scenario.art}" alt="Ruinas de El Archivo Olvidado" width="720" height="520" draggable="false">
      <p class="selector-stamp"><span aria-hidden="true">✓</span> Escenario seleccionado</p>
    </section>`,
    `<section class="selector-page selector-scenario">
      <p class="selector-kicker">${scenario.name}</p>
      <h1 tabindex="-1">${scenario.title}</h1>
      <p>Sobrevive a la tinta durante ${C.duration / 60} minutos y derrota al ${scenario.boss}.</p>
      <dl class="selector-facts">
        <div><dt><span aria-hidden="true">⌛</span> Duración</dt><dd>${C.duration / 60} minutos</dd></div>
        <div><dt><span aria-hidden="true">✦</span> Jefe final</dt><dd>${scenario.boss}</dd></div>
      </dl>
      <div class="selector-actions">
        <button class="selector-back" type="button" data-page="cover">← Volver</button>
        <button class="selector-primary" type="button" data-action="choose-scenario" data-scenario="${scenario.id}">Elegir personaje →</button>
      </div>
    </section>`,
  ];
}

export function characterSelection(inspected: Character, page: number, forRun: boolean, practice: boolean) {
  const first = page * rosterPageSize;
  const playable = inspected.status === "playable";
  const portraits = roster.slice(first, first + rosterPageSize).map((character) => {
    const badge = character.status === "locked" ? "Bloqueado" : character.status === "concept" ? "Concepto" : "";
    return `<button type="button" class="selector-portrait" data-character="${character.id}" data-availability="${character.status}"
      aria-pressed="${character.id === inspected.id}">
      <img src="${character.portrait}" alt="" draggable="false">
      <span class="selector-portrait-name">${character.name}${badge ? `<small>${badge}</small>` : ""}</span>
    </button>`;
  }).join("");
  const pages = rosterPageCount();
  const pagination = pages <= 1 ? "" : `<nav class="selector-pagination" aria-label="Páginas de personajes">
      <button type="button" data-roster-page="${page - 1}"${page === 0 ? " disabled" : ""} aria-label="Página anterior">←</button>
      <span>${page + 1} / ${pages}</span>
      <button type="button" data-roster-page="${page + 1}"${page === pages - 1 ? " disabled" : ""} aria-label="Página siguiente">→</button>
    </nav>`;
  return [
    `<section class="selector-page selector-roster">
      <h1 tabindex="-1">${forRun ? "Elige tu personaje" : "Personajes"}</h1>
      <div class="selector-portraits" aria-label="Retratos">${portraits}</div>${pagination}
    </section>`,
    `<section class="selector-page selector-character" aria-label="Ficha del personaje">
      <h2>${inspected.name}</h2>
      ${playable ? `<div class="selector-profile">
        <img class="selector-hero" src="${inspected.art}" alt="" draggable="false">
        <dl class="selector-facts">
          <div><dt><span aria-hidden="true">♥</span> Vida</dt><dd>${C.health}</dd></div>
          <div><dt><span aria-hidden="true">⚔</span> Arma</dt><dd>${weapons[pilgrimStarter].name}</dd></div>
          <div><dt><span aria-hidden="true">⌛</span> Recarga</dt><dd>${C.burstCooldown} s</dd></div>
        </dl>
      </div>
      <div class="selector-special">
        <img src="${special}" alt="" width="209" height="133" draggable="false">
        <div><h3>Página en blanco</h3><p class="selector-kicker">Espacio · ${C.burstCost} de tinta</p>
        <p>Golpea y empuja enemigos. Borra los disparos cercanos.</p></div>
      </div>` : `<img class="selector-concept" src="${inspected.portrait}" alt="" draggable="false">
        <p class="selector-kicker">${inspected.status === "concept" ? "Concepto visual" : "Personaje bloqueado"}</p>
        <p>${inspected.status === "concept" ? "Este personaje aún no está disponible para jugar." : "Más historias por descubrir."}</p>`}
      ${forRun ? `<p class="selector-current-scenario">${archiveScenario.name}${practice ? " · Partida de prueba" : ""}</p>
      <div class="selector-actions">
        <button class="selector-back" type="button" data-page="chapter">← Cambiar escenario</button>
        <button class="selector-primary" type="button" data-action="start"${playable ? "" : " disabled"}>Empezar partida →</button>
      </div>` : `<div class="selector-actions">
        <button class="selector-back" type="button" data-page="cover">← Volver</button>
        <button class="selector-primary" type="button" data-page="chapter">Elegir escenario →</button>
      </div>`}
    </section>`,
  ];
}

export function selectorBook(navigation: string, progress: string, [left, right]: string[], layout: string) {
  return `<main class="selector-book" data-selector-layout="${layout}">
    <img class="selector-cover" src="${book}" alt="" width="1671" height="941" draggable="false">
    ${navigation}${progress}<div class="selector-pages">${left}${right}</div>
  </main>`;
}
