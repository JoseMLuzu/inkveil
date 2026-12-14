import { relics } from "./relics";
import { relicArt } from "./relic-art";

import cartographer from "/assets/player/el-cartografo/front.png?url";
import cronistaPortrait from "/assets/player/la-cronista/portrait.png?url";
import borradoPortrait from "/assets/player/el-borrado/portrait.png?url";
import { specialKey, type CharacterId } from "./character-config";
import portrait from "/assets/player/direcciones/idle-poses.png?url";
import burstInk from "/assets/vfx/arrow-hit.png?url";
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
      <div class="vital-label"><span><i aria-hidden="true">♥</i> Vida</span><span id="hp-text" title="◈ Escudo de papel"></span></div>
      <div class="bar health" id="hp-meter" role="meter" aria-label="Vida" aria-valuemin="0"><i id="hp"></i></div>
      <div class="vital-label seal-counter"><span><i class="seal-coin" aria-hidden="true"></i> Sellos</span><span id="coins"></span></div>
      <small id="ailment" role="status"></small>
    </div>
  </section>
  <div class="night"><small id="arena-caption">El Archivo Olvidado</small><strong id="clock"></strong><div class="timeline"><i id="time-fill"></i></div></div>
  <div class="tools">
    <button type="button" id="sound" aria-label="Sonido" title="Sonido"><span class="sound-icon" aria-hidden="true"><i></i></span></button>
    <button type="button" id="settings" aria-label="Ajustes" title="Ajustes"><span aria-hidden="true">⚙</span></button>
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
      <div id="inventory" aria-label="Armas equipadas"></div>
    </div>
    <div class="special-hud">
    <button type="button" id="burst-button" class="burst-control" aria-label="Especial (${specialKey.label})" aria-describedby="burst">
      <span class="burst-emblem" aria-hidden="true"><i style="--burst-art:url('${burstInk}')"></i></span>
      <kbd>${specialKey.label}</kbd><span id="burst-name" class="burst-name" aria-hidden="true"></span><span id="burst"></span>
    </button>
    <div id="ultimate-meter" class="bar ultimate-meter" role="meter" aria-label="Carga de definitiva"
      aria-valuemin="0" aria-valuemax="100" hidden><i id="ultimate"></i></div>
    </div>
    <div class="hud-passive-group"><div id="passive-items" aria-label="Reliquias equipadas"></div><span id="kills"></span></div>
  </div>
  <div class="experience"><span id="level" class="${paper}"></span><div id="xp-meter" class="bar xp" role="meter" aria-label="Experiencia" aria-valuemin="0"><i id="xp"></i></div><small id="xp-text"></small></div>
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
  const category = card.completes ? "Completa fusión" : kind === "weapon" ? owned ? "Mejora de arma" : "Nueva arma" : card.category;
  const advancement = /^(\d+) → (\d+) \/ (\d+)$/.exec(card.level);
  const level = item && advancement ? ["Nivel I / III", "Nivel II / III", "Nivel III / III"][Number(advancement[1])] : advancement ? `Nivel ${card.level}` : card.level;
  const pips = advancement ? Array.from({ length: Number(advancement[3]) }, (_, i) => {
    const index = i + 1;
    const state = index === Number(advancement[2]) ? "next" : index <= Number(advancement[1]) ? "owned" : "";
    return `<i class="${state}"></i>`;
  }).join("") : "";
  const primary = card.completes ? "✦ " + card.completes : item?.receta ? item.receta.map(i=>relics[i].nombre).join(" + ") : card.fusion ? `${fusionRecipes[card.fusion].damage} de daño base` : "";
  const effect = item ? null : /^(\d+ de daño[^.]*|\+[^.;]+|Recupera [^.]+)[.;]\s*/.exec(card.description);
  const description = effect ? card.description.slice(effect[0].length) : card.description;
  return `<button type="button" class="card${item?" relic-card":""}" data-kind="${kind}" data-choice="${index}">
    <span class="card-top"><small>${category}</small></span>
    <span class="card-art">${item ? relicIcon(item.id) : card.fusion ? fusionPortrait(card.fusion) : weapon ? weaponArtwork(id, owned + 1) : `<span class="card-seal" aria-hidden="true"><i>${mark(card.id)}</i></span>`}</span>
    <span class="card-name">${card.name}</span>
    <em>${level}</em>
    ${pips ? `<span class="card-pips" aria-hidden="true">${pips}</span>` : ""}
    ${primary || effect ? `<strong class="card-stat">${primary || effect?.[1]}</strong>` : ""}
    ${description ? `<span class="card-description">${description}</span>` : ""}
    <span class="card-action">Elegir <kbd>${index + 1}</kbd></span>
  </button>`;
}
