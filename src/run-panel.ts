import { volumeControls, type Mix } from "./audio-settings";
import { shopButton } from "./legacy-shop";
import { economy } from "./legacy";
import { specialKey } from "./character-config";
import theater from "/assets/arena/teatro_base.png?url";
import garden from "/assets/arena/jardin-de-tinta.png?url";
import chapterArt from "/assets/menu/capitulo-el-archivo.jpg?url";
import { relicFusionLabel, relicRequirements } from "./relics";
import { fusionRequirements } from "./fusion-config";
import { hudLoadout, hudRelics } from "./ink-hud";
import type { Game } from "./model";
import { practicePicker } from "./practice";
import { weapons } from "./progression";

export function runPanel(g: Game, elapsed: string, mix: Mix) {
  const paused = g.state === "paused";
  const won = g.state === "won";
  const heading = paused ? "Partida en pausa" : won ? g.scenario.victory : "La tinta te alcanzó";
  const chapter = g.practice ? "Partida de prueba" : g.scenario.name;
  const label = paused ? chapter : `${won ? "Victoria" : "Derrota"} · ${chapter}`;
  return `<section class="overlay run-overlay" role="dialog" aria-modal="true" aria-labelledby="run-title">
    <div class="run-panel" data-outcome="${g.state}">
      <header class="run-plate">
        <img src="${g.scenarioId === "jardin_de_tinta" ? garden : g.scenarioId === "teatro_marionetas" ? theater : chapterArt}" alt="" width="640" height="288">
        <div class="run-plate-copy">
          <span class="run-caption">${label}</span>
          <h1 id="run-title">${heading}</h1>
        </div>
      </header>
      <div class="run-copy">
        <dl class="run-stats">
          <div><dt>Tiempo</dt><dd>${elapsed}</dd></div>
          <div><dt>Derrotados</dt><dd>${g.kills}</dd></div>
          <div><dt>Nivel</dt><dd>${g.level}</dd></div>
        </dl>
        ${paused ? "" : `<div class="run-reward"><strong>${g.practice ? "Prueba · Sin recompensas" : "+" + g.coins + " sellos" + (won ? " (incluye " + g.relic.coins(g,economy.victory) + " por victoria)" : "")}</strong>${shopButton(g.legacy.balance)}</div>`}
        <div class="run-loadout">
          <strong>${g.character.name}</strong>
          <div class="run-items" aria-label="Armas equipadas">${hudLoadout(g)}</div>
          <div class="run-items" aria-label="Reliquias equipadas">${hudRelics(g)}</div>
        </div>
        ${paused ? `<details id="pause-settings"><summary>Ajustes</summary><div class="pause-settings">
          <button type="button" class="aura-setting book-setting" data-pause-sound></button>
          ${volumeControls(mix)}
          <button type="button" class="aura-setting book-setting" data-pause-quality></button>
          <button type="button" class="aura-setting book-setting" data-aura></button>
        </div></details>
        <details><summary>Controles</summary><div class="instructions">
          <span><kbd>WASD</kbd> / flechas · Mover</span><span><kbd>${specialKey.label}</kbd> · ${g.character.special.name}</span><span><kbd>Mayús</kbd> · Dash</span>
          <span><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> · Elegir mejora</span><span><kbd>F</kbd> · Fusiones</span>
        </div></details>
        <details><summary>Requisitos de fusión</summary><p>${fusionRequirements}</p><p><b>Relicario · Dos piezas desde nivel ${relicFusionLabel} · Gratis</b><br>${relicRequirements.join("<br>")}</p></details>`
        : `<details><summary>Mejoras obtenidas (${g.history.length})</summary><p>${g.history.join(" · ") || "Sin mejoras"}</p></details>
        <div class="run-starters">
          <span class="starter">Arma inicial<strong>${weapons[g.character.starter].name}</strong></span>
          ${g.practice ? practicePicker(g.practice) : ""}
        </div>`}
        <div class="run-actions">
          ${paused ? "" : '<button type="button" class="book-control" data-return-menu>Volver al menú</button>'}
          <button type="button" class="book-control book-primary" id="start">${paused ? "Continuar" : "Jugar de nuevo"}${paused ? " <kbd>Esc</kbd>" : ""}</button>
        </div>
      </div>
    </div>
  </section>`;
}
