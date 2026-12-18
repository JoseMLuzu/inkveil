import { characterLore } from "./character-lore";
import { bosses } from "./boss-motion";
import { specialIcons } from "./hud-icons";
import quill from "/assets/intro/pluma.png?url";
import garden from "/assets/arena/jardin-de-tinta.png?url";
import { scenarios, type ScenarioId } from "./archive-layout";
import archive from "/assets/menu/selector/archive.jpg?url";
import inkCircle from "/assets/menu/selector/special.jpg?url";
import { weaponArtwork } from "./weapon-art";
import pilgrim from "/assets/menu/selector/pilgrim.png?url";
import chroniclerArt from "/assets/player/la-cronista/portrait.png?url";
import erasedArt from "/assets/player/el-borrado/portrait.png?url";
import cartographer from "/assets/player/el-cartografo/front.png?url";
import { C } from "./config";
import { characterPreviewSize } from "./atlas-motion";
import { routeTuning, characters, isCharacterId, specialKey, ultimateCharge } from "./character-config";
import { weapons } from "./progression";

import moon from "/assets/arena/luna_carton.png?url";
import theater from "/assets/arena/teatro_base.png?url";

type Character = {
  id: string;
  name: string;
  portrait: string;
  art?: string;
  status: "playable" | "locked";
};

const archiveScenario = {
  id: "archivo_olvidado",
  name: scenarios.archivo_olvidado.name,
  chapter: "Capítulo I",
  title: "Hasta el amanecer",
  boss: bosses.archivo_olvidado.name,
  art: archive,
} as const;

export const chapters = {
  archivo_olvidado: archiveScenario,
  jardin_de_tinta: {
    id: "jardin_de_tinta",
    name: scenarios.jardin_de_tinta.name,
    chapter: "Capítulo II",
    title: "El loto de papel",
    boss: bosses.jardin_de_tinta.name,
    art: garden,
  },
  teatro_marionetas: {
    id: "teatro_marionetas",
    name: scenarios.teatro_marionetas.name,
    chapter: "Capítulo III",
    title: "El último acto",
    boss: bosses.teatro_marionetas.name,
    art: theater,
  },
} as const;

export const roster: readonly Character[] = [
  { id: "peregrino", name: characters.peregrino.name, portrait: pilgrim, art: pilgrim, status: "playable" },
  { id: "el_borrado", name: characters.el_borrado.name, portrait: erasedArt, art: erasedArt, status: "playable" },
  { id: "la_cronista", name: characters.la_cronista.name, portrait: chroniclerArt, art: chroniclerArt, status: "playable" },
  { id: "el_cartografo", name: characters.el_cartografo.name, portrait: cartographer, art: cartographer, status: "playable" },
];

export const rosterPageSize = 4;
export const rosterPageCount = () => Math.ceil(roster.length / rosterPageSize);

export function scenarioSelection(id: ScenarioId, chosenHero?: string) {
  return [
    `<section class="selector-page stage-choice">
      <div class="chapter-picker" role="group" aria-label="Escenario">
        ${Object.values(chapters).map(item => `<button type="button" data-chapter="${item.id}" aria-pressed="${id === item.id}">
          <span class="stage-scene">
            <img src="${item.art}" alt="" draggable="false">
            ${item.id === "teatro_marionetas" ? `<img class="stage-moon" src="${moon}" alt="" draggable="false">` : ""}
            <span class="stage-wind" aria-hidden="true">${Array.from({length: 9}, (_, i) => `<i style="--i:${i}"></i>`).join("")}</span>
          </span>
          <span class="stage-number">${item.chapter}</span>
          <span class="stage-seal" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M6 16l7 8L28 7 13 19Z"/></svg></span>
          <span class="stage-caption"><span class="stage-name">${item.name}</span>
            <span class="stage-subtitle">${item.title}</span>
            <span class="stage-rules">
              <span class="stage-duration"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2H19M5 22H19M7 2V6Q7 9 12 12Q17 9 17 6V2M7 22V18Q7 15 12 12Q17 15 17 18V22M9 19H15"/></svg>${C.duration / 60} min</span>
              <span class="stage-boss"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 4L12 8 22 4 19 16 14 21H10L5 16ZM7 11L10 13M17 11L14 13"/></svg><span class="hud-sr">Jefe final · </span>${item.boss}</span>
            </span></span>
          <span class="stage-quill" aria-hidden="true"><img src="${quill}" alt="" draggable="false"></span>
        </button>`).join("")}
      </div>
      <div class="selector-actions">
        ${chosenHero ? `<p class="selector-current-scenario" data-confirm-run>${chosenHero} · ${chapters[id].name}</p>` : ""}
        <button class="selector-primary" type="button" data-action="choose-scenario" data-scenario="${id}">${chosenHero ? "Empezar partida" : "Elegir personaje"} <span aria-hidden="true">→</span></button>
      </div>
    </section>`,
  ];
}

export function characterSelection(inspected: Character, page: number, forRun: boolean, practice: boolean, scenarioId: ScenarioId, extraHealth: number) {
  const styles = {
    peregrino: "Duelo cercano · Defensa",
    el_borrado: "Movilidad · Ejecución",
    la_cronista: "Control de zona · Desgaste",
    el_cartografo: "Larga distancia · Precisión",
  };
  const first = page * rosterPageSize;
  const id = isCharacterId(inspected.id) ? inspected.id : undefined;
  const definition = id && characters[id];
  const lore = id && characterLore[id];
  const playable = inspected.status === "playable" && id && definition;
  const portraitArt = `<img src="${inspected.art}" alt="Ilustración de ${inspected.name}" draggable="false">`;
  const heroArt = `<div class="selector-motion" data-atlas-preview="${inspected.id}">
      ${portraitArt}
      <canvas hidden tabindex="0" width="${characterPreviewSize.width}" height="${characterPreviewSize.height}" aria-label="Probar movimiento de ${inspected.name}" aria-describedby="preview-controls"></canvas>
    </div>
    <p id="preview-controls" class="selector-motion-help">Clic para probar · WASD</p>`;
  const portraits = roster.slice(first, first + rosterPageSize).map((character) => {
    return `<button type="button" class="selector-portrait" aria-label="${character.name}" title="${character.name}" data-character="${character.id}" data-availability="${character.status}"
      aria-pressed="${character.id === inspected.id}">
      ${isCharacterId(character.id) ? `<img class="portrait-landscape" src="${characterLore[character.id].scene}" alt="" draggable="false">` : ""}
      <img class="portrait-figure" src="${character.portrait}" alt="" draggable="false">
      <span class="selector-portrait-name"><span class="title-drop" aria-hidden="true"></span>${character.name}</span>
    </button>`;
  }).join("");
  const pages = rosterPageCount();
  const pagination = pages <= 1 ? "" : `<nav class="selector-pagination" aria-label="Páginas de personajes">
      <button type="button" data-roster-page="${page - 1}"${page === 0 ? " disabled" : ""} aria-label="Página anterior">←</button>
      <span>${page + 1} / ${pages}</span>
      <button type="button" data-roster-page="${page + 1}"${page === pages - 1 ? " disabled" : ""} aria-label="Página siguiente">→</button>
    </nav>`;
  return [
    `<section class="selector-page selector-roster" style="--landscape:url('${chapters[scenarioId].art}')">
      <figure class="hero-plate" data-location="${inspected.id}"${lore ? ' data-illustrated="true"' : ""}>
        ${lore ? `<img class="hero-setting" src="${lore.scene}" alt="" draggable="false"><span class="hero-ground" aria-hidden="true"></span>` : ""}
        <img class="hero-figure" src="${inspected.art ?? inspected.portrait}" alt="${inspected.name}" draggable="false">
        ${lore ? `<figcaption>${lore.title}</figcaption>` : ""}
      </figure>
      ${lore ? `<p class="hero-biography">${lore.biography}</p>` : ""}
      <div class="selector-portraits" aria-label="Retratos">${portraits}</div>${pagination}
    </section>`,
    `<section class="selector-page selector-character" aria-label="Ficha del personaje" aria-live="polite">
      <h2>${inspected.name}</h2>
      ${playable ? `<p class="selector-kicker">${styles[id]}</p><div class="selector-profile">
        <div class="selector-model">${heroArt}</div>
        <dl class="selector-facts">
          <div class="selector-starter"><dt>Arma inicial</dt>
            <dd>${weaponArtwork(definition.starter)}${weapons[definition.starter].name}</dd></div>
          <div><dt>Vida</dt><dd><span aria-hidden="true">♥</span> ${definition.health + extraHealth}</dd></div>
          ${id === "el_cartografo" ? `<div title="Las flechas ganan daño con la distancia"><dt>Horizonte lejano</dt><dd>+${Math.round(routeTuning.horizon * 100)} % máx.</dd></div>` : ""}
          ${definition.special.type === "cooldown"
            ? `<div><dt>Recarga</dt><dd>${definition.special.cooldown} s</dd></div>`
            : `<div><dt>Carga inicial</dt><dd>${ultimateCharge.initial} / ${ultimateCharge.max}</dd></div>`}
        </dl>
      </div>
      <div class="selector-special">
        <span class="selector-emblem">${specialIcons[id]}</span>
        <div><h3>${definition.special.name}</h3>
          <p class="selector-kicker"><kbd>${specialKey.label}</kbd> ${definition.special.type === "cooldown" ? "Recarga automática" : "Se carga con bajas"}</p>
        </div>
        <p>${definition.special.description}</p>
      </div>` : `<img class="selector-concept" src="${inspected.portrait}" alt="" draggable="false">
        <p class="selector-kicker">Personaje bloqueado</p>
        <p>Más historias por descubrir.</p>`}
      ${forRun ? `<p class="selector-current-scenario">${chapters[scenarioId].name}${practice ? " · Partida de prueba" : ""}</p>` : ""}
      <div class="selector-actions">
        <button class="selector-primary" type="button" ${forRun ? 'data-action="start"' : 'data-page="chapter"'}${playable ? "" : " disabled"}>
          ${forRun ? "Empezar partida" : "Elegir escenario"} <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>`,
  ];
}

export function selectorBook(navigation: string, [left, right = ""]: string[], layout: string, background: string) {
  const selecting = layout === "scenario" || layout === "characters";
  return `<main class="selector-book codex-book" data-selector-layout="${layout}" style="--ink-circle:url('${inkCircle}')">
    <img class="selector-cover" src="${background}" alt="" width="1672" height="941" draggable="false">
    <svg class="ink-binding" viewBox="0 0 48 144" aria-hidden="true">
      <path fill="#220f0f" d="M8 0Q24 18 42 0L31 26 28 14Q23 43 27 81L24 104 21 55 20 23 14 40 16 15Z"/>
      <path fill="#88251b" stroke="#431717" d="M24 18L34 37 24 55 14 37Z"/>
      <path fill="#f3c17c" d="M24 27Q15 43 24 43Q33 43 24 27"/>
      <path class="binding-drop" fill="#42110e" d="M24 90Q16 110 24 110Q32 110 24 90"/>
    </svg>
    ${navigation}<div class="selector-pages">${left}${right}</div>
    <div class="book-hints" aria-hidden="true">
      <span><kbd>←</kbd> <kbd>→</kbd> ${selecting ? "Elegir" : "Explorar"}</span>
      <span><kbd>${selecting ? "Enter" : "Tab"}</kbd> ${selecting ? "Confirmar" : "Navegar"}</span>
      <span><kbd>Esc</kbd> Volver</span>
    </div>
  </main>`;
}
