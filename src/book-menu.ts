import { isCharacterId, specialKey } from "./character-config";
import type { ScenarioId } from "./archive-layout";
import { chapters, characterSelection, roster, rosterPageCount, scenarioSelection, selectorBook } from "./book-selector";
import { mountCharacterPreview } from "./character-preview";
import deskArt from "/assets/menu/mesa-del-archivo.jpg?url";
import { titleScreen } from "./title-screen";
import chapterArt from "/assets/menu/capitulo-el-archivo.jpg?url";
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
const optionsTabs = { sound: "Sonido", image: "Imagen", controls: "Controles", diagnostics: "Diagnóstico" };
type OptionsTab = keyof typeof optionsTabs;
const bestiary = [
  { name: "Borrón", kind: Kind.borron, threat: "Se acerca en grupo y golpea cuerpo a cuerpo." },
  { name: "Tachón", kind: Kind.tachon, threat: "Anuncia una embestida que provoca sangrado." },
  { name: "Recorte", kind: Kind.recorte, threat: "Golpea el suelo y daña a quienes quedan dentro del aviso." },
  { name: "Errata", kind: Kind.errata, threat: "Mantiene la distancia y dispara tinta." },
  { name: "Devorador de brasas", kind: Kind.devorador, threat: "Consume brasas y deja charcos corrosivos." },
  { name: "Devorador del Alba", kind: Kind.boss, threat: "Alterna un anillo y un abanico de proyectiles." },
];

function atlas(url: string, kind: "enemy") {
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
  let scenarioId: ScenarioId = ui.g.scenarioId;
  let inspected = roster[0];
  let rosterPage = 0;
  let changing = false;

  const heroes = roster.filter(hero => hero.status === "playable");
  const cover = () => titleScreen(inspected.status === "playable" ? inspected : heroes[0], ui.soundEnabled);

  function cycleHero(step: number) {
    const index = Math.max(0, heroes.indexOf(inspected));
    inspected = heroes[(index + step + heroes.length) % heroes.length];
    const art = content.querySelector<HTMLImageElement>(".title-hero img")!;
    art.src = inspected.art!;
    content.querySelector(".title-cycle strong")!.textContent = inspected.name;
    if (!ui.low && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      art.animate([{ opacity: .25, translate: "22px 0" }, { opacity: 1, translate: "0 0" }], { duration: 220 });
  }

  function archiveWeaponPicker() {
    return `<label class="book-starter">Consultar arma <select id="book-arsenal">${inkWeaponIds.map((id) =>
      `<option value="${id}"${archiveWeapon === id ? " selected" : ""}>${weapons[id].name}</option>`,
    ).join("")}</select></label>`;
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
      diagnostics: practicePicker(ui.g.practice),
      sound: `<button type="button" class="book-control book-setting" data-setting="sound" aria-pressed="${ui.soundEnabled}">Sonido ${ui.soundEnabled ? "activado" : "desactivado"}</button>`,
      image: `<button type="button" class="book-control book-setting" data-setting="quality" aria-pressed="${!ui.low}">Efectos ${ui.low ? "reducidos" : "altos"}</button>
        <button type="button" class="book-control book-setting" data-aura></button>`,
      controls: `<dl class="book-controls">
        <div><dt>Mover</dt><dd><kbd>WASD</kbd> o flechas</dd></div>
        <div><dt>Especial</dt><dd><kbd>${specialKey.label}</kbd></dd></div>
        <div><dt>Dash</dt><dd><kbd>Mayús</kbd></dd></div>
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
    const side = picking ? `<ol class="book-run-steps" aria-label="Preparar partida">
      <li${forRun ? "" : ' aria-current="step"'}>Escenario</li>
      <li${forRun ? ' aria-current="step"' : ""}>Personaje</li>
    </ol>` : `<nav class="codex-links" aria-label="Menú principal">${(["chapter", "characters", "archive", "options"] as const)
      .filter(key => key !== next).map(key => `<button data-page="${key}">${pages[key]}</button>`).join("")}</nav>`;
    const top = `<header class="stage-header">
      <button class="selector-back" type="button" data-page="${forRun ? "chapter" : "cover"}">‹ &nbsp;Volver</button>
      <h1>${next === "chapter" ? "Elige tu escenario" : forRun ? "Elige tu personaje" : pages[next]}</h1>
      ${side}
    </header>`;
    if (next === "chapter") return selectorBook(top, scenarioSelection(scenarioId, inspected), "scenario");
    if (next === "characters" || forRun)
      return selectorBook(top, characterSelection(inspected, rosterPage, forRun, !!ui.g.practice, scenarioId), "characters");
    const body = next === "archive" ? archive(nextArchive) : options(nextOptions);
    return `${nav}<main class="book-stage book-inside">${body}</main>`;
  }

  function commit(html: string) {
    content.innerHTML = html;
    const preview = content.querySelector<HTMLElement>("[data-atlas-preview]");
    const id = preview?.dataset.atlasPreview;
    ui.menuPreview = preview && id && isCharacterId(id)
      ? mountCharacterPreview(preview, id)
      : undefined;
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
    if (changing ||
      (page === next && archiveTab === nextArchive && optionsTab === nextOptions)) return;
    if ((next === "cover" || next === "chapter") && inspected.status !== "playable") inspected = heroes[0];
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
    focus ?? (next === "cover" ? ".book-open-story" : next === "chapter" ? '[data-chapter][aria-pressed="true"]' : next === "characters" || next === "choose-character" ? '.selector-portrait[aria-pressed="true"]' : "h1"));
  }

  function refreshDetail(focus: string) {
    const top = menu.scrollTop;
    commit(markup(page));
    menu.scrollTop = top;
    content.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
  }

  commit(cover());
  content.querySelector<HTMLButtonElement>(".book-open-story")?.focus({ preventScroll: true });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  content.addEventListener("pointermove", event => {
    if (ui.low || reduced.matches || event.pointerType !== "mouse") return;
    if (page === "chapter" && event.target instanceof Element) {
      const card = event.target.closest<HTMLElement>("[data-chapter]");
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--dx", String((event.clientX - rect.left) / rect.width - .5));
      card.style.setProperty("--dy", String((event.clientY - rect.top) / rect.height - .5));
      return;
    }
    if (page !== "cover") return;
    const home = content.querySelector<HTMLElement>(".book-home")!;
    home.style.setProperty("--pan-x", (event.clientX / innerWidth - .5) * 18 + "px");
    home.style.setProperty("--pan-y", (event.clientY / innerHeight - .5) * 10 + "px");
  });
  content.addEventListener("pointerover", event => {
    if (changing || !(event.target instanceof Element)) return;
    const button = event.target.closest("button:enabled");
    if (button && !(event.relatedTarget instanceof Node && button.contains(event.relatedTarget))) ui.onMenuCue(false);
  });
  content.addEventListener("focusin", event => {
    if (!changing && event.target instanceof HTMLButtonElement && event.target.matches(":focus-visible"))
      ui.onMenuCue(false);
  });
  content.addEventListener("click", (event) => {
    if (changing || !(event.target instanceof Element)) return;
    const b = event.target.closest<HTMLButtonElement>("button");
    if (!b) return;
    if (!b.dataset.setting) ui.onMenuCue(true);
    if (b.dataset.cycle) cycleHero(Number(b.dataset.cycle));
    else if (b.dataset.page && Object.hasOwn(pages, b.dataset.page)) go(b.dataset.page as Page);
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
    } else if (page === "chapter" && b.dataset.chapter && Object.hasOwn(chapters, b.dataset.chapter)) {
      scenarioId = b.dataset.chapter as ScenarioId;
      for (const card of Array.from(content.querySelectorAll<HTMLButtonElement>("[data-chapter]")))
        card.setAttribute("aria-pressed", String(card.dataset.chapter === scenarioId));
      content.querySelector<HTMLElement>('[data-action="choose-scenario"]')!.dataset.scenario = scenarioId;
    } else if (b.dataset.action === "choose-scenario" && page === "chapter" && b.dataset.scenario === scenarioId) {
      go("choose-character");
    } else if (b.dataset.character && (page === "characters" || page === "choose-character")) {
      const character = roster.find(({ id }) => id === b.dataset.character);
      if (!character || character === inspected) return;
      inspected = character;
      refreshDetail(`[data-character="${character.id}"]`);
    } else if (b.dataset.rosterPage !== undefined && (page === "characters" || page === "choose-character")) {
      const nextPage = Number(b.dataset.rosterPage);
      if (!Number.isInteger(nextPage) || nextPage < 0 || nextPage >= rosterPageCount()) return;
      rosterPage = nextPage;
      refreshDetail("[data-character]");
    } else if (b.dataset.action === "start" && page === "choose-character" &&
      inspected.status === "playable" && isCharacterId(inspected.id)) {
      const character = inspected.id;
      void navigate(() => ui.onStart(character, scenarioId), { duration: 1000, prepare: () => ui.prepareArena(character, scenarioId) });
    } else if (b.dataset.setting === "sound" || b.dataset.setting === "quality") {
      if (b.dataset.setting === "sound") ui.toggleSound();
      else ui.toggleQuality();
      const scroll = menu.scrollTop;
      commit(markup(page));
      menu.scrollTop = scroll;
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
    if (changing || event.altKey || event.metaKey || event.ctrlKey || event.target instanceof HTMLSelectElement) return;
    const active = event.target;
    if (active instanceof HTMLButtonElement) {
      const horizontal = Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft");
      const vertical = Number(event.key === "ArrowDown") - Number(event.key === "ArrowUp");
      if (page === "cover" && event.key === "Enter") {
        event.preventDefault();
        if (!event.repeat) active.click();
        return;
      }
      if (page === "cover" && (horizontal || vertical)) {
        event.preventDefault();
        if (horizontal) {
          ui.onMenuCue(false);
          cycleHero(horizontal);
        } else {
          const actions = Array.from(content.querySelectorAll<HTMLButtonElement>(".title-action"));
          const index = actions.indexOf(active);
          actions[index < 0 ? 0 : (index + vertical + actions.length) % actions.length].focus();
        }
        return;
      }
      if (active.dataset.chapter && (horizontal || vertical)) {
        event.preventDefault();
        const other = content.querySelector<HTMLButtonElement>('[data-chapter][aria-pressed="false"]')!;
        other.focus();
        other.click();
        return;
      }
      if (event.key === "Enter" && !event.repeat && (active.dataset.chapter ||
          (page === "choose-character" && active.dataset.character)) && active.getAttribute("aria-pressed") === "true") {
        event.preventDefault();
        content.querySelector<HTMLButtonElement>(".selector-primary:enabled")?.click();
        return;
      }
    }
    const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };
    const step = offsets[event.key];
    if (step && event.target instanceof HTMLButtonElement && event.target.matches("[data-character]")) {
      const portraits = Array.from(content.querySelectorAll<HTMLButtonElement>("button[data-character]"));
      const index = portraits.indexOf(event.target);
      const target = portraits[Math.min(portraits.length - 1, Math.max(0, index + step))];
      if (target && target !== active) {
        target.focus();
        target.click();
      }
      event.preventDefault();
      return;
    }
    if (event.key === "Escape" && page !== "cover") {
      event.preventDefault();
      go(page === "choose-character" ? "chapter" : "cover");
    }
  });
}
