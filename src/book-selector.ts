import book from "/assets/menu/selector/book.jpg?url";
import archive from "/assets/menu/selector/archive.jpg?url";
import special from "/assets/menu/selector/special.jpg?url";
import pilgrim from "/assets/menu/selector/pilgrim.png?url";
import pilgrimPortrait from "/assets/menu/selector/peregrino.png?url";
import chroniclerArt from "/assets/player/la-cronista/portrait.png?url";
import erasedArt from "/assets/player/el-borrado/portrait.png?url";
import lockedOne from "/assets/menu/selector/bloqueado_1.png?url";
import lockedTwo from "/assets/menu/selector/bloqueado_2.png?url";
import lockedThree from "/assets/menu/selector/bloqueado_3.png?url";
import { C } from "./config";
import { characterPreviewSize } from "./atlas-motion";
import { characters, isCharacterId, specialKey, ultimateCharge } from "./character-config";
import { weapons } from "./progression";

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
  { id: "peregrino", name: characters.peregrino.name, portrait: pilgrimPortrait, art: pilgrim, status: "playable" },
  { id: "el_borrado", name: characters.el_borrado.name, portrait: erasedArt, art: erasedArt, status: "playable" },
  { id: "la_cronista", name: characters.la_cronista.name, portrait: chroniclerArt, art: chroniclerArt, status: "playable" },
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
  const definition = isCharacterId(inspected.id) ? characters[inspected.id] : undefined;
  const playable = inspected.status === "playable" && definition;
  const portraitArt = `<img src="${inspected.art}" alt="Ilustración de ${inspected.name}" draggable="false">`;
  const interactiveArt = inspected.id === "la_cronista"
    ? `<button class="selector-preview-trigger" data-preview-start type="button" aria-label="Ver animación de ${inspected.name}">${portraitArt}</button>`
    : portraitArt;
  const heroArt = playable && inspected.id !== "peregrino" ? `<div class="selector-motion" data-atlas-preview="${inspected.id}">
      ${interactiveArt}
      <canvas hidden tabindex="0" width="${characterPreviewSize.width}" height="${characterPreviewSize.height}" aria-label="Animación de ${inspected.name}" aria-describedby="preview-controls"></canvas>
    </div>
    <p id="preview-controls" class="selector-motion-help">Selecciona la vista y usa WASD o las flechas.</p>`
    : `<img class="selector-hero" src="${inspected.art}" alt="" draggable="false">`;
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
        <div>${heroArt}</div>
        <dl class="selector-facts">
          <div><dt><span aria-hidden="true">♥</span> Vida</dt><dd>${definition.health}</dd></div>
          <div><dt><span aria-hidden="true">⚔</span> Arma</dt><dd>${weapons[definition.starter].name}</dd></div>
          ${definition.special.type === "ink"
            ? `<div><dt><span aria-hidden="true">⌛</span> Recarga</dt><dd>${definition.special.cooldown} s</dd></div>`
            : `<div><dt><span aria-hidden="true">✦</span> Carga inicial</dt><dd>${ultimateCharge.initial} / ${ultimateCharge.max}</dd></div>`}
        </dl>
      </div>
      <div class="selector-special" data-character="${inspected.id}">
        ${inspected.id === "peregrino" ? `<img src="${special}" alt="" width="209" height="133" draggable="false">` : ""}
        <div><h3>${definition.special.name}</h3><p class="selector-kicker">${specialKey.label} · ${definition.special.type === "ink" ? `${definition.special.cost} de tinta` : `Definitiva · ${ultimateCharge.max} de carga`}</p>
        <p>${definition.special.description}</p></div>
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
