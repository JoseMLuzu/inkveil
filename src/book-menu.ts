import deskArt from "/assets/menu/mesa-del-archivo.jpg?url";
import coverArt from "/assets/menu/portada-inkveil.png?url";
import chapterArt from "/assets/menu/capitulo-el-archivo.jpg?url";
import pilgrimArt from "/assets/player/direcciones/idle-poses.png?url";
import waveArt from "/assets/vfx/pagina-en-blanco/onda.png?url";
import { fusionPortrait } from "./fusion-art";
import { fusionIds, fusionLevel, fusionRecipes, type FusionId } from "./fusion-config";
import { C } from "./config";
import { enemySpecs, Kind } from "./enemy-clips";
import { enemyWalkArt } from "./enemy-view";
import { practicePicker } from "./practice";
import { preloadImage } from "./image-preload";
import { inkWeaponIds, isInkWeapon, type InkWeaponId } from "./ink-config";
import { pilgrimStarter, weapons } from "./progression";
import { weaponArtwork } from "./weapon-art";
import type { UI } from "./ui";

const pages = {
  cover: "Portada", chapter: "Jugar", characters: "Personajes", "choose-character": "Elegir personaje",
  archive: "Archivo", options: "Opciones",
};
type Page = keyof typeof pages;
const archiveTabs = { weapons: "Armas", enemies: "Enemigos", story: "Historia", fusions: "Fusiones" };
type ArchiveTab = keyof typeof archiveTabs;
const optionsTabs = { sound: "Sonido", image: "Imagen", controls: "Controles" };
type OptionsTab = keyof typeof optionsTabs;
const bestiary = [
  { name: "Borrón", kind: Kind.borron, threat: "Se acerca en grupo y golpea cuerpo a cuerpo." },
  { name: "Tachón", kind: Kind.tachon, threat: "Anuncia una embestida que provoca sangrado." },
  { name: "Recorte", kind: Kind.recorte, threat: "Golpea el suelo y daña a quienes quedan dentro del aviso." },
  { name: "Errata", kind: Kind.errata, threat: "Mantiene la distancia y dispara tinta." },
  { name: "Devorador de brasas", kind: Kind.devorador, threat: "Consume brasas y deja charcos corrosivos." },
  { name: "Devorador del Alba", kind: Kind.boss, threat: "Alterna un anillo y un abanico de proyectiles." },
];

function atlas(url: string, kind: "pilgrim" | "enemy" | "wave") {
  return `<span class="book-atlas book-atlas-${kind}" aria-hidden="true"><img src="${url}" alt="" draggable="false"></span>`;
}

function enemyPortrait(kind: number) {
  const art = enemyWalkArt(kind);
  return art ? atlas(art, "enemy") : '<span class="book-boss-mark" aria-hidden="true">✦</span>';
}

function tabs<T extends string>(labels: Record<T, string>, id: string, selected: T) {
  return (Object.entries(labels) as [T, string][]).map(([key, label]) =>
    `<button type="button" class="book-control" data-${id}="${key}" aria-pressed="${key === selected}">${label}</button>`,
  ).join("");
}

function spread(left: string, right: string) {
  return `<div class="book-spread"><section class="book-leaf">${left}</section>
    <span class="book-binding" aria-hidden="true"></span>
    <section class="book-leaf">${right}</section></div>`;
}

export function mountBookMenu(host: HTMLElement, ui: UI) {
  host.innerHTML = `<section class="book-menu" aria-label="Menú de Inkveil">
    <div class="book-room" aria-hidden="true"></div><div class="book-motes" aria-hidden="true"></div>
    <div class="book-content"></div><p class="book-status" role="status" aria-live="polite"></p>
  </section>`;
  const menu = host.querySelector<HTMLElement>(".book-menu")!;
  const content = menu.querySelector<HTMLElement>(".book-content")!;
  const status = menu.querySelector<HTMLElement>(".book-status")!;
  menu.style.setProperty("--book-desk", `url("${deskArt}")`);
  let page: Page = "cover";
  let archiveWeapon: InkWeaponId = pilgrimStarter;
  let archiveTab: ArchiveTab = "enemies";
  let optionsTab: OptionsTab = "sound";
  let enemyIndex = 0;
  let recipeId: FusionId = "split_sentence";
  let scenarioSelected = false;
  let characterSelected = false;
  let changing = false;

  const cover = () => `<main class="book-stage book-home">
    <h1 class="book-home-title">Inkveil</h1>
    <div class="book-cover-art">
      <img src="${coverArt}" alt="" width="1672" height="941" draggable="false" fetchpriority="high">
    </div>
    <button type="button" class="book-cover-button book-open-story" data-page="chapter"><span>Abrir historia</span></button>
    <nav class="book-cover-links" aria-label="Menú principal">
      <button type="button" class="book-cover-button" data-page="characters">Personajes</button>
      <button type="button" class="book-cover-button" data-page="archive">Archivo</button>
      <button type="button" class="book-cover-button" data-page="options">Opciones</button>
    </nav>
  </main>`;

  function chapter() {
    return spread(`
      <h1 tabindex="-1">Elige un escenario</h1>
      <button type="button" class="book-chapter-entry" data-action="choose-scenario">
        <img src="${chapterArt}" alt="" width="640" height="288" draggable="false">
        <span>El Archivo Olvidado <i aria-hidden="true">→</i></span>
      </button>`, `
      <p class="book-kicker">Capítulo I</p>
      <h2>Hasta el amanecer</h2>
      <p>Sobrevive a la tinta durante ocho minutos y derrota al Devorador del Alba.</p>
      <div class="book-leaf-actions">
        <button type="button" class="book-control" data-page="cover">Volver</button>
      </div>`);
  }

  function archiveWeaponPicker() {
    return `<label class="book-starter">Consultar arma <select id="book-arsenal">${inkWeaponIds.map((id) =>
      `<option value="${id}"${archiveWeapon === id ? " selected" : ""}>${weapons[id].name}</option>`,
    ).join("")}</select></label>`;
  }

  function characters(forRun: boolean) {
    const portrait = atlas(pilgrimArt, "pilgrim");
    return spread(`
      <h1 tabindex="-1">${forRun ? "Elige un personaje" : "Personajes"}</h1>
      ${forRun ? `<button type="button" class="book-pilgrim book-character-choice" data-action="choose-pilgrim" aria-pressed="${characterSelected}">
        ${portrait}
        <span class="book-character-label">El Peregrino <small data-character-label>${characterSelected ? "Seleccionado" : "Seleccionar"}</small></span>
      </button>` : `<figure class="book-pilgrim">${portrait}</figure>`}`, `
      ${forRun ? '<p class="book-kicker">El Archivo Olvidado</p>' : ""}
      <h2>El Peregrino</h2>
      <div class="book-note">
        ${atlas(waveArt, "wave")}
        <div><small>Especial · Espacio</small><h3>Página en blanco</h3><p>Expande una onda que golpea, empuja enemigos y borra disparos. Consume ${C.burstCost} de tinta.</p></div>
      </div>
      ${forRun ? `<div class="book-setup"><span class="book-starter">Arma inicial<strong>${weapons[pilgrimStarter].name}</strong></span>${practicePicker(ui.g.practice)}</div>` : `<dl class="book-stats"><div><dt>Vida inicial</dt><dd>${C.health}</dd></div><div><dt>Recarga del especial</dt><dd>${C.burstCooldown} s</dd></div></dl>`}
      <div class="book-leaf-actions">
        <button type="button" class="book-control" data-page="${forRun ? "chapter" : "cover"}">${forRun ? "Volver al escenario" : "Volver"}</button>
        ${forRun
          ? `<button type="button" class="book-control book-primary" data-action="start"${characterSelected ? "" : " disabled"}>Empezar partida <span aria-hidden="true">→</span></button>`
          : '<button type="button" class="book-control book-primary" data-page="chapter">Elegir escenario <span aria-hidden="true">→</span></button>'}
      </div>`);
  }

  function archive(tab: ArchiveTab) {
    const enemy = bestiary[enemyIndex];
    const stats = enemySpecs[enemy.kind];
    const recipe = fusionRecipes[recipeId];
    const speed = new Intl.NumberFormat("es", { maximumFractionDigits: 1 }).format(stats.speed);
    const lists: Record<ArchiveTab, string> = {
      enemies: `<div class="book-bestiary" aria-label="Enemigos">${bestiary.map((entry, index) =>
        `<button type="button" class="book-control book-enemy-entry" data-enemy="${index}" aria-pressed="${enemyIndex === index}">${enemyPortrait(entry.kind)}<span>${entry.name}</span></button>`,
      ).join("")}</div>`,
      weapons: archiveWeaponPicker(),
      story: '<p>Capítulo I · El Archivo Olvidado</p>',
      fusions: `<div class="book-recipe-list" aria-label="Recetas de fusión">${fusionIds.map((id) =>
        `<button type="button" class="book-control" data-recipe="${id}" aria-pressed="${recipeId === id}">${fusionRecipes[id].name}</button>`,
      ).join("")}</div>`,
    };
    const entries: Record<ArchiveTab, string> = {
      enemies: `<h2>${enemy.name}</h2><div class="book-enemy-art">${enemyPortrait(enemy.kind)}</div>
        <p>${enemy.threat}</p><dl class="book-stats"><div><dt>Vida base</dt><dd>${stats.hp}</dd></div><div><dt>Velocidad base</dt><dd>${speed} m/s</dd></div></dl>`,
      weapons: `<h2 data-weapon-name>${weapons[archiveWeapon].name}</h2><div class="book-weapon-preview">${weaponArtwork(archiveWeapon)}</div><p data-weapon-description>${weapons[archiveWeapon].description}</p>`,
      fusions: `<h2>${recipe.name}</h2><div class="book-weapon-preview book-fusion-preview">${fusionPortrait(recipeId)}</div>
        <p>${recipe.description}</p>
        <div class="book-ingredients" aria-label="Armas necesarias">${recipe.pair.map((id) =>
          `<span>${weaponArtwork(id, fusionLevel)}<span>${weapons[id].name}<small>Nivel ${fusionLevel}</small></span></span>`,
        ).join("")}</div>
        <p class="book-note-line">Requiere el Manuscrito de fusión que deja un Recorte.</p>`,
      story: `<h2>El Archivo Olvidado</h2><img class="book-story-art" src="${chapterArt}" alt="">
        <p>En un archivo que se deshace en tinta, el Peregrino aguanta hasta el amanecer. Los fragmentos de relato permiten mejorar sus armas y las brasas alimentan su reserva de tinta.</p>`,
    };
    return spread(`
      <h1 tabindex="-1">Archivo</h1><nav class="book-tabs" aria-label="Secciones del archivo">${tabs(archiveTabs, "archive", tab)}</nav>
      ${lists[tab]}<div class="book-leaf-actions"><button type="button" class="book-control" data-page="cover">Volver</button></div>`, entries[tab]);
  }

  function options(tab: OptionsTab) {
    const entries: Record<OptionsTab, string> = {
      sound: `<button type="button" class="book-control book-setting" data-setting="sound" aria-pressed="${ui.soundEnabled}">Sonido ${ui.soundEnabled ? "activado" : "desactivado"}</button>`,
      image: `<button type="button" class="book-control book-setting" data-setting="quality" aria-pressed="${!ui.low}">Efectos ${ui.low ? "reducidos" : "altos"}</button>
        <button type="button" class="book-control book-setting" data-aura></button>`,
      controls: `<dl class="book-controls">
        <div><dt>Mover</dt><dd><kbd>WASD</kbd> o flechas</dd></div>
        <div><dt>Página en blanco</dt><dd><kbd>Espacio</kbd></dd></div>
        <div><dt>Abrir fusiones</dt><dd><kbd>F</kbd></dd></div>
        <div><dt>Pausa</dt><dd><kbd>Esc</kbd></dd></div>
        <div><dt>Elegir mejora</dt><dd><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></dd></div>
      </dl>`,
    };
    return spread(`
      <h1 tabindex="-1">Opciones</h1>
      <nav class="book-tabs book-options-tabs" aria-label="Secciones de opciones">${tabs(optionsTabs, "option", tab)}</nav>
      <div class="book-leaf-actions"><button type="button" class="book-control" data-page="cover">Volver</button></div>`, `
      <h2>${optionsTabs[tab]}</h2><div class="book-settings">${entries[tab]}</div>`);
  }

  function markup(next: Page, nextArchive = archiveTab, nextOptions = optionsTab) {
    if (next === "cover") return cover();
    const forRun = next === "choose-character";
    const picking = next === "chapter" || forRun;
    const nav = `<header class="book-header"><button type="button" class="book-brand" data-page="cover" aria-label="Inkveil, volver a la portada">Inkveil</button>
      <nav class="book-navigation" aria-label="Menú principal">${(["chapter", "characters", "archive", "options"] as const).map((key) =>
        `<button type="button" class="book-control" data-page="${key}"${key === next || (key === "chapter" && forRun) ? ' aria-current="page"' : ""}>${pages[key]}</button>`,
      ).join("")}</nav></header>`;
    const progress = picking ? `<ol class="book-run-steps" aria-label="Preparar partida">
      <li${forRun ? "" : ' aria-current="step"'}>Escenario</li>
      <li${forRun ? ' aria-current="step"' : ""}>Personaje</li>
    </ol>` : "";
    const body = next === "chapter" ? chapter() : next === "characters" || forRun ? characters(forRun) :
      next === "archive" ? archive(nextArchive) : options(nextOptions);
    return `${nav}<main class="book-stage book-inside">${progress}${body}</main>`;
  }

  function commit(html: string) {
    content.innerHTML = html;
    const aura = content.querySelector<HTMLButtonElement>("[data-aura]");
    if (aura) ui.bindAuraButton(aura);
    menu.scrollTop = 0;
  }

  async function navigate(change: () => void, options: { duration?: number; prepare?: () => Promise<void> }, focus?: string) {
    if (changing) return;
    changing = true;
    const previous = document.activeElement;
    status.textContent = "Preparando…";
    try {
      if (await ui.navigate(change, options)) {
        status.textContent = "";
        if (focus) content.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
      }
    } catch {
      status.textContent = "No se pudo cargar esta página. Vuelve a intentarlo.";
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus({ preventScroll: true });
    } finally {
      changing = false;
    }
  }

  function go(next: Page, nextArchive = archiveTab, nextOptions = optionsTab, focus?: string) {
    if (changing || (next === "choose-character" && !scenarioSelected) ||
      (page === next && archiveTab === nextArchive && optionsTab === nextOptions)) return;
    const html = markup(next, nextArchive, nextOptions);
    const template = document.createElement("template");
    template.innerHTML = html;
    const images = Array.from(template.content.querySelectorAll("img"), (img) => img.getAttribute("src")!);
    void navigate(() => {
      page = next;
      archiveTab = nextArchive;
      optionsTab = nextOptions;
      commit(html);
    }, { prepare: async () => { await Promise.all([...new Set(images)].map(preloadImage)); } },
    focus ?? (next === "cover" ? ".book-open-story" : "h1"));
  }

  function refreshDetail(focus: string) {
    const top = menu.scrollTop;
    commit(markup(page));
    menu.scrollTop = top;
    content.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
  }

  commit(cover());
  content.addEventListener("click", (event) => {
    if (changing || !(event.target instanceof Element)) return;
    const b = event.target.closest<HTMLButtonElement>("button");
    if (!b) return;
    if (b.dataset.page && Object.hasOwn(pages, b.dataset.page)) go(b.dataset.page as Page);
    else if (b.dataset.archive && Object.hasOwn(archiveTabs, b.dataset.archive))
      go("archive", b.dataset.archive as ArchiveTab, optionsTab, `[data-archive="${b.dataset.archive}"]`);
    else if (b.dataset.option && Object.hasOwn(optionsTabs, b.dataset.option))
      go("options", archiveTab, b.dataset.option as OptionsTab, `[data-option="${b.dataset.option}"]`);
    else if (b.dataset.enemy !== undefined) {
      enemyIndex = Number(b.dataset.enemy);
      refreshDetail(`[data-enemy="${enemyIndex}"]`);
    } else if (b.dataset.recipe && Object.hasOwn(fusionRecipes, b.dataset.recipe)) {
      recipeId = b.dataset.recipe as FusionId;
      refreshDetail(`[data-recipe="${recipeId}"]`);
    } else if (b.dataset.action === "choose-scenario" && page === "chapter") {
      scenarioSelected = true;
      go("choose-character");
    } else if (b.dataset.action === "choose-pilgrim" && page === "choose-character") {
      characterSelected = true;
      b.setAttribute("aria-pressed", "true");
      b.querySelector("[data-character-label]")!.textContent = "Seleccionado";
      const start = content.querySelector<HTMLButtonElement>('[data-action="start"]')!;
      start.disabled = false;
      start.focus();
    } else if (b.dataset.action === "start" && page === "choose-character" && scenarioSelected && characterSelected) {
      void navigate(() => ui.onStart(), { duration: 1000, prepare: ui.prepareArena });
    } else if (b.dataset.setting === "sound" || b.dataset.setting === "quality") {
      if (b.dataset.setting === "sound") ui.toggleSound();
      else ui.toggleQuality();
      commit(markup(page));
      content.querySelector<HTMLElement>(`[data-setting="${b.dataset.setting}"]`)?.focus({ preventScroll: true });
    }
  });
  content.addEventListener("change", (event) => {
    if (changing || !(event.target instanceof HTMLSelectElement)) return;
    if (event.target.matches("[data-practice]")) {
      ui.g.practice = event.target.value;
      return;
    }
    const id = event.target.value;
    if (page !== "archive" || !event.target.matches("#book-arsenal") || !isInkWeapon(id)) return;
    archiveWeapon = id;
    content.querySelector("[data-weapon-name]")!.textContent = weapons[id].name;
    content.querySelector("[data-weapon-description]")!.textContent = weapons[id].description;
    content.querySelector(".book-weapon-preview")!.innerHTML = weaponArtwork(id);
  });
  menu.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && page !== "cover") {
      event.preventDefault();
      go(page === "choose-character" ? "chapter" : "cover");
    }
  });
}
