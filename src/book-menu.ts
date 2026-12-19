import { volumeControls } from "./audio-settings";
import { changes, demoButton, playAttack } from "./codex-demo";
import { manuscript } from "./legacy-shop";
import { upgrades, type Upgrade } from "./legacy";
import { animateGardenPreview, gardenPreview, gardenPortrait } from "./garden-art";
import { animateRelicPreview, relicPreview } from "./relic-preview";
import { garden, gardenEntry, firstGardenKind } from "./garden-config";
import { relicFusionLabel, recipes, relics } from "./relics";
import { relicArt } from "./relic-art";
import { bosses } from "./boss-motion";
import { isCharacterId, specialKey } from "./character-config";
import type { ScenarioId } from "./archive-layout";
import { chapters, characterSelection, roster, rosterPageCount, scenarioSelection, selectorBook } from "./book-selector";
import { mountCharacterPreview } from "./character-preview";
import { titleArtwork, titleScreen } from "./title-screen";
import { codexArtwork, soundEmblem } from "./codex-art";
import chapterArt from "/assets/menu/capitulo-el-archivo.jpg?url";
import { fusionPortrait } from "./fusion-art";
import { manuscriptSource, fusionIds, fusionLevel, fusionRecipes, type FusionId } from "./fusion-config";
import { C } from "./config";
import { enemySpecs, Kind, walkFps } from "./enemy-clips";
import { bossArt, enemyWalkArt } from "./enemy-view";
import { practicePicker } from "./practice";
import { preloadImage } from "./image-preload";
import { inkWeapons, inkWeaponIds, isInkWeapon, type InkWeaponId } from "./ink-config";
import { pilgrimStarter, weapons } from "./progression";
import { weaponArtwork } from "./weapon-art";
import type { UI } from "./ui";

const pages = {
  cover: "Portada", chapter: "Jugar", characters: "Personajes", "choose-character": "Elegir personaje",
  manuscript: "El Manuscrito", archive: "Archivo", options: "Opciones",
};
type Page = keyof typeof pages;
const archiveTabs = { weapons: "Armas", relics: "Relicario", enemies: "Enemigos", story: "Historia", fusions: "Fusiones" };
type ArchiveTab = keyof typeof archiveTabs;
const optionsTabs = { sound: "Sonido", image: "Imagen", controls: "Controles", diagnostics: "Diagnóstico" };
type OptionsTab = keyof typeof optionsTabs;
const bestiary: {name:string;kind:number;threat:string;scenario?:ScenarioId}[] = [
  { name: "Borrón", kind: Kind.borron, threat: "Se acerca en grupo y golpea cuerpo a cuerpo." },
  { name: "Tachón", kind: Kind.tachon, threat: "Las flechas marcan su embestida. Sal de la franja de lado antes de que se llene o sufrirás sangrado." },
  { name: "Recorte", kind: Kind.recorte, threat: "Golpea el suelo cuando la tinta alcanza el borde del círculo. Sal del sello antes del impacto." },
  { name: "Errata", kind: Kind.errata, threat: "Mantiene la distancia y dispara tinta." },
  { name: "Devorador de brasas", kind: Kind.devorador, threat: "Consume sellos de tinta y deja charcos corrosivos." },
  ...Object.values(chapters).map(chapter => ({
    name: chapter.boss, kind: Kind.boss, scenario: chapter.id,
    threat: chapter.id === "archivo_olvidado"
      ? "Esquiva la puntada, busca el pasillo entre las páginas y elimina las hojas que cobran vida."
      : chapter.id === "teatro_marionetas" ? "Busca el hueco entre fachadas y esquiva las máscaras. Cuando se rompan los hilos, sal de la línea de sus pisadas."
      : "Cruza los huecos del vals, aléjate de las flores y evita las espinas.",
  })),
  ...garden.map(entry=>({name:entry.nombre,kind:entry.id+firstGardenKind,threat:entry.descripcion})),
];

function enemyPortrait(entry: typeof bestiary[number]) {
  const plant=gardenEntry(entry.kind);
  if (plant) return gardenPortrait(plant.id);
  const id = "scenario" in entry ? entry.scenario : undefined;
  const art = id ? bossArt[id] : enemyWalkArt(entry.kind);
  const duration = id ? bosses[id].clip.durationMs / 1000 : 6 / walkFps[entry.kind];
  return `<span class="book-atlas" style="--cycle:${duration}s" aria-hidden="true" data-boss="${id ?? ""}">
    <img src="${art}" alt="" draggable="false"></span>`;
}

function tabs<T extends string>(labels: Record<T, string>, id: string, selected: T) {
  return (Object.entries(labels) as [T, string][]).map(([key, label]) =>
    `<button type="button" class="book-control" data-${id}="${key}" aria-pressed="${key === selected}">${label}</button>`,
  ).join("");
}

function spread(left: string, right: string) {
  return [`<section class="selector-page codex-index">${left}</section>`,
    `<section class="selector-page codex-detail" aria-live="polite">${right}</section>`];
}

const optionSymbols = {
  sound: "M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18",
  image: "M2 12Q12 -3 22 12Q12 27 2 12ZM8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0",
  controls: "M2 5H22V19H2ZM6 9h1m4 0h1m4 0h1M6 12h1m4 0h1m4 0h1M8 15h8",
  diagnostics: "M8 2H16M10 2V9L4 19Q3 22 6 22H18Q21 22 20 19L14 9V2M8 14H16",
};

function optionIcon(id: OptionsTab) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${optionSymbols[id]}"/></svg>`;
}

export function mountBookMenu(host: HTMLElement, ui: UI) {
  host.innerHTML = `<section class="book-menu" aria-label="Menú de Inkveil">
    <div class="book-room" aria-hidden="true"></div><div class="book-motes" aria-hidden="true"></div>
    <div class="book-content"></div><p class="book-status" role="status" aria-live="polite"></p>
  </section>`;
  if (!import.meta.env.DEV) ui.g.practice = "";
  const menu = host.querySelector<HTMLElement>(".book-menu")!;
  const content = menu.querySelector<HTMLElement>(".book-content")!;
  const status = menu.querySelector<HTMLElement>(".book-status")!;

  let page: Page = "cover";
  let archiveWeapon: InkWeaponId = pilgrimStarter;
  let weaponLevel = 1;
  let storyId: ScenarioId = "archivo_olvidado";
  let archiveTab: ArchiveTab = "weapons";
  let optionsTab: OptionsTab = "sound";
  let relicIndex=0, relicLevel=0;
  let enemyIndex = 0;
  let recipeId: FusionId = "split_sentence";
  let scenarioId: ScenarioId = ui.g.scenarioId;
  let inspected = roster[0];
  let rosterPage = 0;
  let heroFirst = false;
  let selectedUpgrade: Upgrade = upgrades[0];
  let changing = false;

  const heroes = roster.filter(hero => hero.status === "playable");
  let coverScene = ui.titleRotation.enter();
  const cover = (scene = coverScene) => titleScreen(scene, ui.soundEnabled, ui.g.legacy.balance);

  function archive(tab: ArchiveTab) {
    const enemy = bestiary[enemyIndex];
    const stats = enemySpecs[enemy.kind];
    const plant=gardenEntry(enemy.kind);
    const theater = enemy.scenario === "teatro_marionetas";
    const chapterTwo=!!plant||enemy.scenario==="jardin_de_tinta";
    const recipe = fusionRecipes[recipeId];
    const levels = inkWeapons[archiveWeapon].levels;
    const speed = new Intl.NumberFormat("es", { maximumFractionDigits: 1 }).format(stats.speed);
    const relic = relics[relicIndex];
    const result = recipes.find(r=>r.receta!.includes(relicIndex));
    const page = relic.niveles[relicLevel];
    const lists: Record<ArchiveTab, string> = {
      relics: `<div class="relic-grid" aria-label="Relicario">${relics.map(r=>
        `<button class="book-control" title="${r.nombre}" aria-label="${r.nombre}" aria-pressed="${r.id===relicIndex}" data-relic="${r.id}">
          <img alt="" src="${relicArt[r.icono]}">${r.receta?"<i>✦</i>":""}</button>`).join("")}</div>
          <small>4 espacios · Hasta 2 legendarias · Fusión gratis desde nivel ${relicFusionLabel}</small>`,
      enemies: `<div class="level-picker garden-tabs">
        <button class="book-control" data-enemy-chapter="0" aria-pressed="${!chapterTwo && !theater}">I · Archivo</button>
        <button class="book-control" data-enemy-chapter="${bestiary.findIndex(entry=>entry.kind===firstGardenKind)}" aria-pressed="${chapterTwo}">II · Jardín</button>
        <button class="book-control" data-enemy-chapter="${bestiary.findIndex(entry=>entry.scenario==="teatro_marionetas")}" aria-pressed="${theater}">III · Teatro</button>
        </div><div class="book-bestiary" aria-label="Enemigos">${bestiary.map((entry, index) => (entry.scenario==="teatro_marionetas")!==theater || (!!gardenEntry(entry.kind)||entry.scenario==="jardin_de_tinta")!==chapterTwo?"":
        `<button type="button" class="book-control book-enemy-entry" data-enemy="${index}" aria-pressed="${enemyIndex === index}">${enemyPortrait(entry)}<span>${entry.name}</span></button>`,
      ).join("")}</div>`,
      weapons: `<div class="book-bestiary" aria-label="Armas">${inkWeaponIds.map(id =>
        `<button type="button" class="book-control" data-weapon="${id}" aria-pressed="${id === archiveWeapon}">${weaponArtwork(id)}<span>${weapons[id].name}</span></button>`
      ).join("")}</div>`,
      story: `<div class="story-index">${Object.values(chapters).map(item =>
        `<button class="book-control" data-story="${item.id}" aria-pressed="${item.id === storyId}"><img src="${item.art}" alt=""><span>${item.chapter}<strong>${item.name}</strong></span></button>`
      ).join("")}</div>`,
      fusions: `<div class="book-recipe-list" aria-label="Recetas de fusión">${fusionIds.map((id) =>
        `<button type="button" class="book-control" data-recipe="${id}" aria-pressed="${recipeId === id}">${fusionPortrait(id)}<span>${fusionRecipes[id].name}</span></button>`,
      ).join("")}</div>`,
    };
    const entries: Record<ArchiveTab, string> = {
      relics: `<h2>${relic.nombre}</h2>
        ${relicPreview(relic.id, relicLevel)}${demoButton("Repetir efecto")}
        <div class="level-picker" aria-label="Nivel de la reliquia">${relic.receta?"✦ Legendaria":relic.niveles.map((_,i)=>
          `<button class="book-control" data-rank="${i}" aria-label="Nivel ${i+1}" aria-pressed="${i===relicLevel}">${"I".repeat(i+1)}</button>`).join("")}</div>
        <p>${page.descripcion}</p>
        <div class="relic-recipe">${(relic.receta??result!.receta!).map(i=>
          `<button class="book-control" data-relic="${i}" title="${relics[i].nombre} ${relicFusionLabel}"><img alt="${relics[i].nombre}" src="${relicArt[relics[i].icono]}">${relicFusionLabel}</button>`).join("+")}
          → <button class="book-control" data-relic="${result?.id??relicIndex}">${result?.nombre??relic.nombre}</button></div>`,
      enemies: plant ? `<h2>${enemy.name}</h2>${gardenPreview(plant.id)}${demoButton("Repetir ataque")}
        <div class="level-row"><strong>${plant.ataque}</strong><span>Desde ${Math.floor(plant.desde/60)}:${String(plant.desde%60).padStart(2,"0")}</span></div>
        <p>${enemy.threat}${plant.id===5?" Puede dejar un manuscrito de fusión.":""}</p>
        <dl class="book-stats"><div><dt>Vida</dt><dd>${plant.vida}</dd></div><div><dt>Daño</dt><dd>${plant.danio}</dd></div></dl>` : `<h2>${enemy.name}</h2><div class="book-enemy-art">${enemyPortrait(enemy)}</div>${enemy.scenario ? "" : demoButton("Ver ataque")}
        <p>${enemy.threat}</p><dl class="book-stats"><div><dt>Vida base</dt><dd>${stats.hp}</dd></div><div><dt>Velocidad base</dt><dd>${speed} m/s</dd></div></dl>`,
      weapons: `<h2>${weapons[archiveWeapon].name}</h2><div class="book-weapon-preview">${weaponArtwork(archiveWeapon, weaponLevel)}</div>
        ${demoButton("Ver ataque")}
        <p>${levels[weaponLevel - 1].text}</p>
        <small class="level-change">${changes(archiveWeapon, weaponLevel-1)}</small>
        <div class="level-row"><strong>Nivel ${weaponLevel}</strong><span>${weaponLevel>1 ? levels[weaponLevel-2].damage + " → " : ""}${levels[weaponLevel - 1].damage} de daño</span></div>
        <div class="level-picker" role="group" aria-label="Nivel del arma">${levels.map((_, i) =>
          `<button class="book-control" data-level="${i+1}" aria-pressed="${weaponLevel === i+1}">${i+1}</button>`).join("")}</div>`,
      fusions: `<h2>${recipe.name}</h2><div class="book-weapon-preview book-fusion-preview">${fusionPortrait(recipeId)}</div>
        <p>${recipe.description}</p>
        <div class="book-ingredients" aria-label="Armas necesarias">${recipe.pair.map((id) =>
          `<span>${weaponArtwork(id, fusionLevel)}<span>${weapons[id].name}<small>Nivel ${fusionLevel}</small></span></span>`,
        ).join("")}</div>
        <p class="book-note-line"><strong>Además, recoge un manuscrito.</strong> ${manuscriptSource}</p>`,
      story: `<h2>${chapters[storyId].name}</h2>
        <div class="book-story-art" data-landscape="${storyId}"><img src="${storyId === "archivo_olvidado" ? chapterArt : chapters[storyId].art}" alt=""></div>
        <p>${storyId === "archivo_olvidado"
          ? "Los nombres se borran antes del alba. Cuando el Encuadernador atraviese la página con su aguja, busca el hueco entre las puntadas."
          : storyId === "teatro_marionetas" ? "Sobre el reloj de la tarima, tres máscaras esperan su último acto. Muévete de lado para esquivar los hilos y busca el pasillo libre antes de que se cierre el telón."
          : "Entre las ramas de tinta se abre un camino hacia el loto de papel. Rodea el estanque para separar a la horda y escapa por los senderos laterales."}</p>
        <strong>Jefe final · ${chapters[storyId].boss}</strong>
        <button class="selector-primary" data-read-chapter>Jugar este capítulo →</button>`,
    };
    return spread(`<nav class="book-tabs" aria-label="Secciones del archivo">${tabs(archiveTabs, "archive", tab)}</nav>
      ${lists[tab]}`, entries[tab]);
  }

  function practicePreview() {
    const [kind, id] = ui.g.practice.split(":");
    if (kind === "fusion" && Object.hasOwn(fusionRecipes, id)) return fusionPortrait(id as FusionId);
    if (kind === "max" && isInkWeapon(id)) return weaponArtwork(id, 5);
    return optionIcon("diagnostics");
  }

  function options(tab: OptionsTab) {
    const entries: Record<OptionsTab, string> = {
      diagnostics: practicePicker(ui.g.practice),
      sound: `<button type="button" class="book-control book-setting" data-setting="sound" aria-pressed="${ui.soundEnabled}">Sonido ${ui.soundEnabled ? "activado" : "desactivado"}</button>${volumeControls(ui.mix)}`,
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
    const help = {
      sound: "Ajusta la música del libro y los sonidos del combate.",
      image: "Reduce los efectos para aligerar el combate. El aura añade gotas de tinta o fragmentos de papel al caminar de lado.",
      diagnostics: "Prueba un arma al máximo o una fusión desde el inicio. Elige Partida normal para volver al equipo de tu personaje.",
      controls: "",
    };
    const emblem = tab === "image" ? `<img src="${heroes[0].art}" alt=""><span class="aura-sample" aria-hidden="true"></span>`
      : tab === "diagnostics" ? practicePreview() : tab === "sound" ? soundEmblem() : optionIcon(tab);
    return spread(`<nav class="book-options-tabs" aria-label="Secciones de opciones">${(Object.keys(optionsTabs) as OptionsTab[]).filter(key => key !== "diagnostics" || import.meta.env.DEV).map(key =>
      `<button type="button" class="book-control" data-option="${key}" aria-pressed="${key === tab}">${optionIcon(key)}${optionsTabs[key]}<span aria-hidden="true">›</span></button>`
    ).join("")}</nav>`, `
      <h2>${optionsTabs[tab]}</h2>
      ${help[tab] ? `<div class="option-emblem" data-emblem="${tab}">${emblem}</div><p>${help[tab]}</p>` : ""}
      <div class="book-settings">${entries[tab]}</div>`);
  }

  function markup(next: Page, nextArchive = archiveTab, nextOptions = optionsTab) {
    if (next === "cover") return cover();
    const forRun = next === "choose-character";
    const picking = next === "chapter" || forRun;
    const back = forRun ? "chapter" : next === "chapter" && heroFirst ? "characters" : "cover";
    const side = picking ? `<ol class="book-run-steps" aria-label="Preparar partida">
      ${(heroFirst ? ["Personaje","Escenario"] : ["Escenario","Personaje"]).map(step =>
        `<li${step === (forRun ? "Personaje" : "Escenario") ? ' aria-current="step"' : ""}>${step}</li>`).join("")}
    </ol>` : `<nav class="codex-links" aria-label="Menú principal">${(["chapter", "characters", "archive", "options"] as const)
      .filter(key => key !== next).map(key => `<button data-page="${key}">${pages[key]}</button>`).join("")}</nav>`;
    const top = `<header class="stage-header">
      <button class="selector-back" type="button" data-page="${back}"><span aria-hidden="true">←</span> Volver</button>
      <h1>${next === "chapter" ? "Elige tu escenario" : forRun ? "Elige tu personaje" : pages[next]}</h1>
      ${side}
    </header>`;
    const background = codexArtwork[coverScene];
    if (next === "manuscript") return selectorBook(top, manuscript(ui.g, selectedUpgrade), next, background);
    if (next === "chapter") return selectorBook(top, scenarioSelection(scenarioId, heroFirst ? inspected.name : undefined), "scenario", background);
    if (next === "characters" || forRun)
      return selectorBook(top, characterSelection(inspected, rosterPage, forRun, !!ui.g.practice, scenarioId, ui.g.legacy.bonus("vitality")), "characters", background);
    return selectorBook(top, next === "archive" ? archive(nextArchive) : options(nextOptions), next, background);
  }

  function commit(html: string, detailOnly = false) {
    menu.classList.toggle("reduced-effects", ui.low);
    if (detailOnly) {
      const template = document.createElement("template");
      template.innerHTML = html;
      const index = content.querySelector(".codex-index")!;
      const next = template.content.querySelector(".codex-index")!;
      if (index.querySelector("[data-weapon]") && next.querySelector("[data-weapon]")) {
        for (const button of Array.from(index.querySelectorAll<HTMLButtonElement>("[data-weapon]")))
          button.setAttribute("aria-pressed", String(button.dataset.weapon === archiveWeapon));
      } else index.replaceWith(next);
      content.querySelector(".codex-detail")!.replaceWith(template.content.querySelector(".codex-detail")!);
    } else content.innerHTML = html;
    animateGardenPreview(content, ui.low || matchMedia("(prefers-reduced-motion: reduce)").matches);
    animateRelicPreview(content, ui.low || matchMedia("(prefers-reduced-motion: reduce)").matches);
    const preview = content.querySelector<HTMLElement>("[data-atlas-preview]");
    const id = preview?.dataset.atlasPreview;
    ui.menuPreview = preview && id && isCharacterId(id)
      ? mountCharacterPreview(preview, id)
      : undefined;
    const aura = content.querySelector<HTMLButtonElement>("[data-aura]");
    if (aura) ui.bindAuraButton(aura);
    menu.scrollTop = 0;
    if (page === "cover") void preloadImage(titleArtwork[ui.titleRotation.next]).catch(() => {});
  }

  async function navigate(change: () => void, options: { duration?: number; prepare?: () => Promise<void> }, focus?: string) {
    if (changing) return;
    changing = true;
    const previous = document.activeElement;
    status.textContent = "";
    const prepare = async () => {
      const waiting = window.setTimeout(() => { status.textContent = "Preparando…"; }, 600);
      try { await options.prepare?.(); }
      finally { clearTimeout(waiting); status.textContent = ""; }
    };
    try {
      if (await ui.navigate(change, { ...options, prepare })) {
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
    if (next === "chapter" && page !== "choose-character") heroFirst = page === "characters" && inspected.status === "playable";
    if (next === "choose-character") heroFirst = false;
    if ((next === "cover" || next === "chapter") && inspected.status !== "playable") inspected = heroes[0];
    if (next === "options" && nextOptions === "diagnostics" && !import.meta.env.DEV) return;
    if (next === page && (next === "options" || next === "archive")) {
      archiveTab = nextArchive;
      optionsTab = nextOptions;
      refreshDetail(focus ?? ".codex-index button");
      turnPage();
      return;
    }
    const html = next === "cover" ? cover(ui.titleRotation.next) : markup(next, nextArchive, nextOptions);
    const template = document.createElement("template");
    template.innerHTML = html;
    const images = Array.from(template.content.querySelectorAll("img"), (img) => img.getAttribute("src")!);
    const opening = page === "cover";
    void navigate(() => {
      page = next;
      if (next === "cover") coverScene = ui.titleRotation.enter();
      archiveTab = nextArchive;
      optionsTab = nextOptions;
      commit(html);
      if (!opening) turnPage();
    }, { duration: opening ? 600 : 0, prepare: async () => { await Promise.all([...new Set(images)].map(preloadImage)); } },
    focus ?? (next === "cover" ? ".book-open-story" : next === "chapter" ? '[data-chapter][aria-pressed="true"]'
      : next === "choose-character" || next === "characters" ? '.selector-portrait[aria-pressed="true"]' : '.codex-index button[aria-pressed="true"]'));
  }

  function turnPage() {
    if (ui.low || reduced.matches) return;
    content.querySelector(".selector-pages")?.animate([
      { transform: "perspective(1000px) rotateY(-8deg)", opacity: .64 },
      { transform: "perspective(1000px) rotateY(0)", opacity: 1 }
    ], {duration: 210, easing: "ease-out"});
  }

  function refreshDetail(focus: string) {
    const top = menu.scrollTop;
    commit(markup(page), page === "archive" || page === "options" || page === "manuscript");
    if (!ui.low && !reduced.matches)
      content.querySelector(".codex-detail,.hero-plate")?.animate([{opacity:.75,translate:"0 3px"},{opacity:1,translate:"0"}], {duration:155});
    menu.scrollTop = top;
    content.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
  }

  commit(cover());
  content.querySelector<HTMLButtonElement>(".book-open-story")?.focus({ preventScroll: true });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  content.addEventListener("pointermove", event => {
    if (page === "cover" && event.pointerType === "mouse" && event.target instanceof Element) {
      const option = event.target.closest<HTMLButtonElement>(".title-action");
      if (option && document.activeElement !== option) option.focus({ preventScroll: true });
    }
    if (ui.low || reduced.matches || event.pointerType !== "mouse") return;
    if (event.target instanceof Element && (page === "chapter" || page === "characters" || page === "choose-character")) {
      const card = event.target.closest<HTMLElement>("[data-chapter],.selector-portrait");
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
    if (page === "cover" && event.target instanceof HTMLButtonElement && event.target.matches(".title-action")) {
      content.querySelector("[data-title-selected]")?.removeAttribute("data-title-selected");
      event.target.setAttribute("data-title-selected", "");
    }
    if (!changing && event.target instanceof HTMLButtonElement && event.target.matches(":focus-visible"))
      ui.onMenuCue(false);
  });
  function startSelected() {
    const character = inspected.id;
    if (inspected.status === "playable" && isCharacterId(character))
      void navigate(() => ui.onStart(character, scenarioId), { duration: 1000, prepare: () => ui.prepareArena(character, scenarioId) });
  }
  content.addEventListener("click", (event) => {
    if (changing || !(event.target instanceof Element)) return;
    const b = event.target.closest<HTMLButtonElement>("button");
    if (!b) return;
    // WebKit can leave focus on the document after pointer activation.
    if (document.activeElement !== b) b.focus({ preventScroll: true });
    if (b.hasAttribute("data-replay") && archiveTab === "weapons") ui.onPreview(archiveWeapon);
    else if (!b.dataset.setting) ui.onMenuCue(true);
    if (b.hasAttribute("data-replay")) {
      if (archiveTab === "weapons" || (archiveTab === "enemies" && !gardenEntry(bestiary[enemyIndex].kind)))
        playAttack(content, archiveWeapon, bestiary[enemyIndex].kind);
      else {
        const demo = content.querySelector<HTMLElement>(".garden-preview,.relic-preview")!;
        const motions = demo.getAnimations({subtree:true});
        if (motions.length) for (const motion of motions) {
          if (ui.low || reduced.matches) motion.effect?.updateTiming({iterations:1,fill:"forwards"});
          motion.currentTime = 0;
          motion.play();
        }
        else {
          animateRelicPreview(content, false);
          for (const motion of demo.getAnimations({subtree:true})) motion.effect?.updateTiming({iterations:1});
        }
      }
    } else if (b.hasAttribute("data-shop")) go("manuscript");
    else if (b.dataset.upgrade && upgrades.includes(b.dataset.upgrade as Upgrade)) {
      selectedUpgrade = b.dataset.upgrade as Upgrade;
      refreshDetail(`[data-upgrade="${selectedUpgrade}"]`);
    } else if (b.hasAttribute("data-engrave") && ui.g.buyUpgrade(selectedUpgrade)) {
      const pages = content.querySelector(".selector-pages")!;
      pages.innerHTML = manuscript(ui.g, selectedUpgrade, true).join("");
      (pages.querySelector<HTMLElement>("[data-engrave]:enabled") ?? pages.querySelector<HTMLElement>('[aria-pressed=true]'))?.focus({preventScroll:true});
    } else if (b.dataset.page && Object.hasOwn(pages, b.dataset.page)) go(b.dataset.page as Page);
    else if (b.dataset.archive && Object.hasOwn(archiveTabs, b.dataset.archive))
      go("archive", b.dataset.archive as ArchiveTab, optionsTab, `[data-archive="${b.dataset.archive}"]`);
    else if (b.dataset.option && Object.hasOwn(optionsTabs, b.dataset.option))
      go("options", archiveTab, b.dataset.option as OptionsTab, `[data-option="${b.dataset.option}"]`);
    else if (b.dataset.relic !== undefined) {
      relicIndex=Number(b.dataset.relic);
      relicLevel=0;
      refreshDetail(`[data-relic="${relicIndex}"]`);
    } else if (b.dataset.rank !== undefined) {
      relicLevel=Number(b.dataset.rank);
      refreshDetail(`[data-rank="${relicLevel}"]`);
    }
    else if (b.dataset.weapon && isInkWeapon(b.dataset.weapon)) {
      archiveWeapon = b.dataset.weapon;
      refreshDetail(`[data-weapon="${archiveWeapon}"]`);
    } else if (b.dataset.level) {
      weaponLevel = Number(b.dataset.level);
      refreshDetail(`[data-level="${weaponLevel}"]`);
    } else if (b.dataset.story && Object.hasOwn(chapters, b.dataset.story)) {
      storyId = b.dataset.story as ScenarioId;
      refreshDetail(`[data-story="${storyId}"]`);
    } else if (b.hasAttribute("data-read-chapter")) {
      scenarioId = storyId;
      if (inspected.status !== "playable") inspected = heroes[0];
      go("choose-character");
    } else if (b.dataset.enemyChapter !== undefined) {
      enemyIndex=Number(b.dataset.enemyChapter);
      refreshDetail(`[data-enemy-chapter="${enemyIndex}"]`);
    } else if (b.dataset.enemy !== undefined) {
      enemyIndex = Number(b.dataset.enemy);
      refreshDetail(`[data-enemy="${enemyIndex}"]`);
    } else if (b.dataset.recipe && Object.hasOwn(fusionRecipes, b.dataset.recipe)) {
      recipeId = b.dataset.recipe as FusionId;
      refreshDetail(`[data-recipe="${recipeId}"]`);
    } else if (page === "chapter" && b.dataset.chapter && Object.hasOwn(chapters, b.dataset.chapter)) {
      scenarioId = b.dataset.chapter as ScenarioId;
      const confirmation = content.querySelector("[data-confirm-run]");
      if (confirmation) confirmation.textContent = inspected.name + " · " + chapters[scenarioId].name;
      for (const card of Array.from(content.querySelectorAll<HTMLButtonElement>("[data-chapter]")))
        card.setAttribute("aria-pressed", String(card.dataset.chapter === scenarioId));
      content.querySelector<HTMLElement>('[data-action="choose-scenario"]')!.dataset.scenario = scenarioId;
    } else if (b.dataset.action === "choose-scenario" && page === "chapter" && b.dataset.scenario === scenarioId) {
      if (heroFirst) startSelected();
      else go("choose-character");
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
      startSelected();
    } else if (b.dataset.setting === "sound" || b.dataset.setting === "quality") {
      if (b.dataset.setting === "sound") {
        ui.toggleSound();
        if (page === "cover") {
          b.setAttribute("aria-pressed", String(ui.soundEnabled));
          return;
        }
      } else ui.toggleQuality();
      const scroll = menu.scrollTop;
      commit(markup(page), page === "archive" || page === "options");
      menu.scrollTop = scroll;
      content.querySelector<HTMLElement>(`[data-setting="${b.dataset.setting}"]`)?.focus({ preventScroll: true });
    }
  });
  content.addEventListener("change", (event) => {
    if (changing || !(event.target instanceof HTMLSelectElement)) return;
    if (import.meta.env.DEV && event.target.matches("[data-practice]")) {
      ui.g.practice = event.target.value;
      const preview = content.querySelector('[data-emblem="diagnostics"]');
      if (preview) preview.innerHTML = practicePreview();
      return;
    }
  });
  menu.addEventListener("keydown", (event) => {
    if (changing || event.altKey || event.metaKey || event.ctrlKey || event.target instanceof HTMLSelectElement) return;
    const active = event.target;
    if (active instanceof HTMLButtonElement) {
      if (active.dataset.upgrade && event.key === "Enter") {
        event.preventDefault();
        if (!event.repeat) content.querySelector<HTMLButtonElement>("[data-engrave]:enabled")?.focus();
        return;
      }
      if (event.repeat && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); return; }
      const horizontal = Number(event.key === "ArrowRight") - Number(event.key === "ArrowLeft");
      const vertical = Number(event.key === "ArrowDown") - Number(event.key === "ArrowUp");
      const group = active.closest(".manuscript-list,.book-tabs,.book-options-tabs,.book-bestiary,.book-recipe-list,.relic-grid,.story-index,.level-picker");
      if (group && (horizontal || vertical)) {
        event.preventDefault();
        const items = Array.from(group.querySelectorAll<HTMLButtonElement>("button"));
        const mobile = matchMedia("(max-width:730px)").matches;
        const columns = group.matches(".relic-grid") ? 4
          : mobile && group.matches(".book-tabs") ? 3
          : group.matches(".manuscript-list,.book-bestiary,.book-recipe-list") || (mobile && group.matches(".book-options-tabs")) ? 2 : 1;
        const leaveTabs = group.matches(".book-tabs") && columns === 1 && vertical;
        const target = leaveTabs ? undefined : items[items.indexOf(active) + (horizontal || vertical * columns)];
        if (target) { target.focus(); target.click(); }
        else if (vertical === 1 && group.matches(".book-tabs"))
          content.querySelector<HTMLButtonElement>(".codex-index > div button[aria-pressed=true]")?.focus();
        else if (vertical === -1)
          content.querySelector<HTMLButtonElement>(".book-tabs [aria-pressed=true]")?.focus();
        return;
      }
      if (page === "cover" && event.key === "Enter") {
        event.preventDefault();
        if (!event.repeat) active.click();
        return;
      }
      if (page === "cover" && active.matches(".title-action") && (horizontal || vertical)) {
        event.preventDefault();
        const actions = Array.from(content.querySelectorAll<HTMLButtonElement>(".title-action"));
        const index = actions.indexOf(active);
        actions[(index + (vertical || horizontal) + actions.length) % actions.length].focus();
        return;
      }
      if (active.dataset.chapter && (horizontal || vertical)) {
        event.preventDefault();
        const cards = Array.from(content.querySelectorAll<HTMLButtonElement>("[data-chapter]"));
        const other = cards[(cards.indexOf(active) + (horizontal || vertical) + cards.length) % cards.length];
        other.focus();
        other.click();
        return;
      }
      if (event.key === "Enter" && !event.repeat && (active.dataset.chapter ||
          ((page === "choose-character" || page === "characters") && active.dataset.character)) && active.getAttribute("aria-pressed") === "true") {
        event.preventDefault();
        content.querySelector<HTMLButtonElement>(".selector-primary:enabled")?.click();
        return;
      }
    }
    const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 };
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
      content.querySelector<HTMLButtonElement>(".selector-back")?.click();
    }
  });
}
