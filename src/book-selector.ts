import { bosses } from "./boss-motion";
import book from "/assets/menu/selector/book.jpg?url";
import garden from "/assets/arena/jardin-de-tinta.png?url";
import { scenarios, type ScenarioId } from "./archive-layout";
import archive from "/assets/menu/selector/archive.jpg?url";
import special from "/assets/menu/selector/special.jpg?url";
import pilgrim from "/assets/menu/selector/pilgrim.png?url";
import chroniclerArt from "/assets/player/la-cronista/portrait.png?url";
import erasedArt from "/assets/player/el-borrado/portrait.png?url";
import cartographer from "/assets/player/el-cartografo/front.png?url";
import lockedTwo from "/assets/menu/selector/bloqueado_2.png?url";
import lockedThree from "/assets/menu/selector/bloqueado_3.png?url";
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
  { id: "bloqueado_2", name: "Por descubrir", portrait: lockedTwo, status: "locked" },
  { id: "bloqueado_3", name: "Por descubrir", portrait: lockedThree, status: "locked" },
];

export const rosterPageSize = 6;
export const rosterPageCount = () => Math.ceil(roster.length / rosterPageSize);

export function scenarioSelection(id: ScenarioId, hero: Character) {
  const traveler = hero.status === "playable" ? hero : roster[0];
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
            <span class="stage-subtitle">${item.title}</span></span>
          <span class="stage-traveler" aria-hidden="true"><img src="${traveler.art}" alt="" draggable="false"></span>
        </button>`).join("")}
      </div>
      <div class="selector-actions">
        <div class="stage-rules">
          <span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 2h14M5 22h14M7 2v4c0 3 3 4 5 6-2 2-5 3-5 6v4M17 2v4c0 3-3 4-5 6 2 2 5 3 5 6v4M8 19h8"/></svg>
            <span><small>Supervivencia</small>${C.duration / 60} minutos</span></span>
          <span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l6 4h6l6-4-2 10-4 7H9l-4-7ZM7 11l3 2m7-2-3 2M12 16v4"/></svg>
            <span><small>Jefe final</small><span data-stage-boss>${chapters[id].boss}</span></span></span>
        </div>
        <button class="selector-primary" type="button" data-action="choose-scenario" data-scenario="${id}">Elegir personaje <span aria-hidden="true">➜</span></button>
      </div>
    </section>`,
  ];
}

export function characterSelection(inspected: Character, page: number, forRun: boolean, practice: boolean, scenarioId: ScenarioId, extraHealth: number) {
  const first = page * rosterPageSize;
  const definition = isCharacterId(inspected.id) ? characters[inspected.id] : undefined;
  const playable = inspected.status === "playable" && definition;
  const portraitArt = `<img src="${inspected.art}" alt="Ilustración de ${inspected.name}" draggable="false">`;
  const heroArt = `<div class="selector-motion" data-atlas-preview="${inspected.id}">
      ${portraitArt}
      <canvas hidden tabindex="0" width="${characterPreviewSize.width}" height="${characterPreviewSize.height}" aria-label="Probar movimiento de ${inspected.name}" aria-describedby="preview-controls"></canvas>
    </div>
    <p id="preview-controls" class="selector-motion-help">Clic para mover · WASD / flechas</p>`;
  const portraits = roster.slice(first, first + rosterPageSize).map((character) => {
    return `<button type="button" class="selector-portrait" data-character="${character.id}" data-availability="${character.status}"
      aria-pressed="${character.id === inspected.id}">
      <img src="${character.portrait}" alt="" draggable="false">
      ${character.id === inspected.id ? '<span class="stage-seal" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M6 16l7 8L28 7 13 19Z"/></svg></span>' : ""}
      <span class="selector-portrait-name">${character.name}</span>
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

      <div class="selector-portraits" style="--landscape:url('${chapters[scenarioId].art}')" aria-label="Retratos">${portraits}</div>${pagination}
    </section>`,
    `<section class="selector-page selector-character" aria-label="Ficha del personaje">
      <h2>${inspected.name}</h2>
      ${playable ? `<div class="selector-profile">
        <div>${heroArt}</div>
        <dl class="selector-facts">
          <div><dt><span aria-hidden="true">♥</span> Vida</dt><dd>${definition.health + extraHealth}</dd></div>
          ${inspected.id === "el_cartografo" ? `<div title="Las flechas ganan daño con la distancia"><dt>Horizonte lejano</dt><dd>Hasta +${Math.round(routeTuning.horizon * 100)} %</dd></div>` : ""}
          <div><dt><span aria-hidden="true">⚔</span> Arma</dt><dd>${weapons[definition.starter].name}</dd></div>
          ${definition.special.type === "cooldown"
            ? `<div><dt><span aria-hidden="true">⌛</span> Recarga</dt><dd>${definition.special.cooldown} s</dd></div>`
            : `<div><dt><span aria-hidden="true">✦</span> Carga inicial</dt><dd>${ultimateCharge.initial} / ${ultimateCharge.max}</dd></div>`}
        </dl>
      </div>
      <div class="selector-special" data-character="${inspected.id}">
        ${inspected.id === "peregrino" ? `<img src="${special}" alt="" width="209" height="133" draggable="false">` : ""}
        <div><h3>${definition.special.name}</h3><p class="selector-kicker">${specialKey.label} · ${definition.special.type === "cooldown" ? "Recarga automática" : "Se carga con bajas"}</p>
        <p>${definition.special.description}</p></div>
      </div>` : `<img class="selector-concept" src="${inspected.portrait}" alt="" draggable="false">
        <p class="selector-kicker">Personaje bloqueado</p>
        <p>Más historias por descubrir.</p>`}
      ${forRun ? `<p class="selector-current-scenario">${chapters[scenarioId].name}${practice ? " · Partida de prueba" : ""}</p>
      <div class="selector-actions">

        <button class="selector-primary" type="button" data-action="start"${playable ? "" : " disabled"}>Empezar partida →</button>
      </div>` : `<div class="selector-actions">

        <button class="selector-primary" type="button" data-page="chapter"${playable ? "" : " disabled"}>Elegir escenario →</button>
      </div>`}
    </section>`,
  ];
}

export function selectorBook(navigation: string, [left, right = ""]: string[], layout: string) {
  return `<main class="selector-book" data-selector-layout="${layout}">
    <img class="selector-cover" src="${book}" alt="" width="1671" height="941" draggable="false">
    ${navigation}<div class="selector-pages">${left}${right}</div>
  </main>`;
}
