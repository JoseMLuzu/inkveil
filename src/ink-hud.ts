import { cardCopy } from "./card-copy";
import { relics } from "./relics";
import { relicArt } from "./relic-art";

import cartographer from "/assets/player/el-cartografo/front.png?url";
import cronistaPortrait from "/assets/player/la-cronista/portrait.png?url";
import borradoPortrait from "/assets/player/el-borrado/portrait.png?url";
import { specialKey, type CharacterId } from "./character-config";
import portrait from "/assets/player/direcciones/idle-poses.png?url";
import { dashIcon, tallyIcon } from "./hud-icons";
import { fusionPortrait } from "./fusion-art";
import { fusionRecipes } from "./fusion-config";
import { weaponArtwork } from "./weapon-art";
import { weapons, type Card, type WeaponId } from "./progression";
import type { Game } from "./model";

const marks: Record<string, string> = {
  bounce: "↪", magnet: "∩", duration: "◷", haste: "»", range: "↗",
  vitality: "♥", vitalInk: "✚", heal: "✚", growth: "♧", growth2: "♧",
};
const mark = (id: string) => marks[id] ?? "✦";
const paper = "hud-paper";

export const hudPortraits: Record<CharacterId, string> = { peregrino: portrait, el_borrado: borradoPortrait, la_cronista: cronistaPortrait, el_cartografo: cartographer };

export const inkHud = `
<header class="hud-top">
  <section class="resources" aria-label="Recursos">
    <span class="hud-portrait" aria-hidden="true"><img id="hud-character-image" src="${portrait}" alt=""></span>
    <div class="hud-vitals">
      <div class="vital-label"><span id="hp-text"></span><span id="shield" title="Escudo de papel"></span></div>
      <div class="bar health" id="hp-meter" role="meter" aria-label="Vida" aria-valuemin="0"><i id="hp"></i></div>
      <div class="hud-tallies">
        <span title="Sellos de tinta"><i class="seal-coin" aria-hidden="true"></i><span class="hud-sr">Sellos </span><span id="coins"></span></span>
        <span title="Enemigos derrotados">${tallyIcon}<span class="hud-sr">Derrotados </span><span id="kills"></span></span>
      </div>
      <small id="ailment" role="status"></small>
    </div>
  </section>
  <div class="night"><small class="hud-sr" id="arena-caption">El Archivo Olvidado</small><strong id="clock"></strong><div class="timeline"><i id="time-fill"></i></div></div>
  <div class="tools">
    <button type="button" id="sound" aria-label="Sonido" title="Sonido"><span class="sound-icon" aria-hidden="true"><i></i></span></button>
    <button type="button" id="settings" aria-label="Ajustes" title="Ajustes"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8">
        <path d="M10 2H14L15 5L17 6L20 5L22 9L20 11V13L22 15L20 19L17 18L15 19L14 22H10L9 19L7 18L4 19L2 15L4 13V11L2 9L4 5L7 6L9 5Z"/>
        <circle cx="12" cy="12" r="3.5"/>
      </svg></button>
    <button type="button" id="pause" aria-label="Pausa (Escape)" title="Pausa (Esc)"><span class="pause-icon" aria-hidden="true"></span></button>
  </div>
</header>
<div id="boss-signature" role="status" hidden></div>
<section id="boss" aria-label="Jefe" hidden>
  <span id="boss-name"></span>
  <div id="boss-meter" class="bar" role="meter" aria-label="Vida del jefe" aria-valuemin="0"><i id="boss-health"></i></div>
</section>
<div id="notice" role="status"></div>
<footer class="hud-bottom">
  <div class="hud-collection">
    <div class="hud-armory">
      <button type="button" id="fusion-button" hidden></button>
      <div class="hud-case">
        <div id="inventory" aria-label="Armas equipadas"></div>
        <div id="passive-items" aria-label="Reliquias equipadas"></div>
      </div>
    </div>
    <div class="special-hud">
      <button type="button" id="burst-button" class="burst-control" aria-label="Especial (${specialKey.label})" aria-describedby="burst">
        <span class="burst-emblem" aria-hidden="true"><i id="special-icon"></i></span>
        <span class="burst-copy">
          <span id="burst-name" class="burst-name"></span>
          <span class="burst-status"><kbd>${specialKey.label}</kbd><span id="burst"></span></span>
        </span>
      </button>
      <div id="ultimate-meter" role="meter" aria-label="Carga de definitiva" aria-valuemin="0" aria-valuemax="100" hidden></div>
    </div>
    <button type="button" id="dash-button" class="dash-hud" title="Esquiva con Shift" aria-label="Esquiva (Shift)">
      <span class="burst-emblem">${dashIcon}</span><kbd>Shift</kbd>
    </button>
  </div>
  <div class="experience"><span id="level"></span><div id="xp-meter" class="bar xp" role="meter" aria-label="Experiencia" aria-valuemin="0"><i id="xp"></i></div><small id="xp-text"></small></div>
</footer>
<div id="overlay"></div><pre id="debug" hidden></pre>`;

function weaponSlot(g: Game, id: WeaponId, level: number) {
  const info = weapons[id];
  const evolved = g.build.evolved.includes(id);
  const name = evolved ? info.evolution ?? info.name : info.name;
  const progress = `${level}/${info.max}`;
  return `<div class="hud-weapon" role="img" aria-label="${name}, ${evolved ? "evolucionada" : "nivel " + progress}" title="${name} · ${evolved ? "Evolucionada" : progress}">
    <span class="hud-weapon-art ${paper}">${weaponArtwork(id, level)}<small aria-hidden="true">${evolved ? "✧" : progress}</small></span>
    <span class="hud-pips" aria-hidden="true">${Array.from({ length: info.max }, (_, i) => `<i${i < level ? ' class="lit"' : ""}></i>`).join("")}</span>
  </div>`;
}

export function hudLoadout(g: Game) {
  return Object.entries(g.build.weapons)
    .map(([id, level]) => weaponSlot(g, id as WeaponId, level))
    .concat((g.build.fusions ?? []).map((id) => {
      const { name } = fusionRecipes[id];
      return `<div class="hud-weapon" role="img" aria-label="${name}, fusión" title="${name} · Fusión"><span class="hud-weapon-art ${paper}">${fusionPortrait(id)}<small aria-hidden="true">✦</small></span></div>`;
    }))
    .join("");
}

function relicIcon(id:number) {
  return `<img class="passive-icon" alt="" src="${relicArt[relics[id].icono]}">`;
}

export function hudRelics(g: Game, previous?: Game["build"]["relics"]) {
  return Object.entries(g.build.relics??{}).map(([key, level]) => {
    const id = Number(key);
    const item = relics[id];
    const name = item.nombre;
    const max = item.niveles.length;
    const upgraded = previous !== undefined && level > (previous[id] ?? 0);
    const icon = relicIcon(id);
    return `<span class="hud-passive ${paper}${item.receta?" legendary":""}${upgraded ? " passive-upgraded" : ""}" role="img" aria-label="${name} · Nivel ${level} de ${max}" title="${name} · ${item.niveles[level-1].descripcion}">
      ${icon}${item.receta?"<small>✦</small>":""}<span class="hud-pips" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<i class="${i < level ? "lit" : ""}${upgraded && i === level - 1 ? " fresh" : ""}"></i>`).join("")}</span>
    </span>`;
  }).join("");
}

export function upgradeCard(card: Card, index: number, g: Game) {
  const id = card.id.replace(/^evolve:/, "") as WeaponId;
  const weapon = Object.hasOwn(weapons, id);
  const owned = g.build.weapons[id] ?? 0;
  const item = card.relic===undefined ? undefined : relics[card.relic];
  const kind = item ? item.receta ? "fusion" : "passive" : card.fusion ? "fusion" : card.category === "Evolución" ? "evolution" : weapon ? "weapon" : "restoration";
  const category = kind === "fusion" ? "Fusión" : item ? "Reliquia" : kind === "weapon" ? "Arma" : card.category;
  const [level, effect, description] = cardCopy(card);
  const pair = card.fusion ? fusionRecipes[card.fusion].pair : undefined;
  const ingredients = item?.receta?.map(relicIcon) ?? pair?.map(w => weaponArtwork(w, g.build.weapons[w]));
  const recipe = item?.receta?.map(i => relics[i].nombre).join(" + ") ?? card.level;
  const label = [category, card.name, card.level, ingredients && item ? recipe : "", card.description, card.completes, index + 1].filter(Boolean).join(". ");
  return `<button type="button" class="card" data-kind="${kind}" data-choice="${index}" aria-label="${label}" title="${card.description}">
    <span class="card-top"><small>${category}</small></span>
    <span class="card-art">${item ? relicIcon(item.id) : card.fusion ? fusionPortrait(card.fusion) : weapon ? weaponArtwork(id, owned + 1) : `<span class="card-seal" aria-hidden="true"><i>${mark(card.id)}</i></span>`}</span>
    <span class="card-name">${card.name}</span>
    <span class="card-rule" aria-hidden="true"></span>
    ${level ? `<em>${level}</em>` : ""}
    ${effect ? `<strong class="card-stat">${effect}</strong>` : ""}
    ${description ? `<span class="card-description">${description}</span>` : ""}
    ${card.completes ? `<span class="card-completes">✦ Completa ${card.completes}</span>` : ""}
    ${ingredients ? `<span class="card-pair" title="${recipe}" aria-label="${recipe}">${ingredients.join("")}</span>` : ""}
    <kbd>${index + 1}</kbd>
  </button>`;
}
