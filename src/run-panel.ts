import chapterArt from "/assets/menu/capitulo-el-archivo.jpg?url";
import { hudLoadout, hudPassives } from "./ink-hud";
import { inkWeaponIds } from "./ink-config";
import type { Game } from "./model";
import { practicePicker } from "./practice";
import { weapons } from "./progression";

export function runPanel(g: Game, elapsed: string, requirements: string) {
  const paused = g.state === "paused";
  const won = g.state === "won";
  const heading = paused ? "Partida en pausa" : won ? "El Archivo vio el alba" : "La tinta te alcanzó";
  const chapter = g.practice ? "Partida de prueba" : "El Archivo Olvidado";
  const label = paused ? chapter : `${won ? "Victoria" : "Derrota"} · ${chapter}`;
  return `<section class="overlay run-overlay" role="dialog" aria-modal="true" aria-labelledby="run-title">
    <div class="run-panel" data-outcome="${g.state}">
      <header class="run-plate">
        <img src="${chapterArt}" alt="" width="640" height="288">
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
        <div class="run-loadout">
          <div class="run-items" aria-label="Armas equipadas">${hudLoadout(g)}</div>
          <div class="run-items" aria-label="Pasivas equipadas">${hudPassives(g)}</div>
        </div>
        ${paused ? `<details id="pause-settings"><summary>Ajustes</summary><div class="pause-settings">
          <button type="button" class="aura-setting" data-pause-sound></button>
          <button type="button" class="aura-setting" data-pause-quality></button>
          <button type="button" class="aura-setting" data-aura></button>
        </div></details>
        <details><summary>Controles</summary><div class="instructions">
          <span><kbd>WASD</kbd> / flechas · Mover</span><span><kbd>Espacio</kbd> · Página en blanco</span>
          <span><kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> · Elegir mejora</span><span><kbd>F</kbd> · Fusiones</span>
        </div></details>
        <details><summary>Requisitos de evolución</summary><p>${requirements}</p></details>`
        : `<details><summary>Mejoras obtenidas (${g.history.length})</summary><p>${g.history.join(" · ") || "Sin mejoras"}</p></details>
        <div class="run-starters">
          <label class="starter">Arma inicial
            <select id="starter">${(["spark", ...inkWeaponIds] as const).map((id) =>
              `<option value="${id}"${g.starter === id ? " selected" : ""}>${weapons[id].name}</option>`,
            ).join("")}</select>
          </label>
          ${practicePicker(g.practice)}
        </div>`}
        <div class="run-actions">
          ${paused ? "" : '<button type="button" class="book-control" data-return-menu>Volver al menú</button>'}
          <button type="button" class="book-control book-primary" id="start">${paused ? "Continuar" : "Jugar de nuevo"}${paused ? " <kbd>Esc</kbd>" : ""}</button>
        </div>
      </div>
    </div>
  </section>`;
}
