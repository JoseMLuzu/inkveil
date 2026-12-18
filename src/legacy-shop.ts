import { economy, upgrades } from "./legacy";
import type { Game } from "./model";
import { passiveArtwork } from "./passive-art";

export function shopButton(balance: number) {
  return `<button type="button" class="legacy-open" data-shop aria-label="El Manuscrito · ${balance} sellos"><i class="seal-coin" aria-hidden="true"></i><b data-balance>${balance}</b> El Manuscrito</button>`;
}

export function openShop(game: Game, cue: (confirm: boolean) => void) {
  const dialog = document.createElement("dialog");
  const { legacy } = game;
  dialog.className = "legacy-shop";
  dialog.setAttribute("aria-labelledby", "legacy-title");
  dialog.innerHTML = `<header><h2 id="legacy-title">Mejoras permanentes</h2>
    <div class="legacy-wallet" role="status"></div>
    <button type="button" aria-label="Cerrar" autofocus>×</button></header>
    <p>Conservas los sellos incluso si pierdes. Empuje del Peregrino solo afecta a Página en blanco.</p>
    <div class="legacy-grid"></div>`;
  const grid = dialog.querySelector<HTMLElement>(".legacy-grid")!;
  const wallet = dialog.querySelector<HTMLElement>(".legacy-wallet")!;
  function render() {
    wallet.innerHTML = `<i class="seal-coin" aria-hidden="true"></i> ${legacy.balance} sellos ${legacy.temporary ? "· Solo en esta sesión" : ""}`;
    grid.innerHTML = upgrades
      .map((id) => {
        const { name, step, unit } = economy.upgrades[id];
        const rank = legacy.levels[id];
        const cost = economy.prices[rank];
        const value = legacy.bonus(id);
        return `<article>${passiveArtwork(id)}<div><h3>${name}</h3>
        <span>Nivel ${rank} / ${economy.prices.length}</span>
        <strong>+${value}${unit}${cost ? " → +" + (value + step) + unit : ""}</strong></div>
        <button type="button" data-buy="${id}" aria-label="${cost ? `Mejorar ${name} por ${cost} sellos` : `${name} al máximo`}"
          ${!cost || cost > legacy.balance ? "disabled" : ""}>${cost ? `<i class="seal-coin" aria-hidden="true"></i> ${cost}` : "Máximo"}</button></article>`;
      })
      .join("");
    for (const id of upgrades) {
      grid.querySelector<HTMLButtonElement>(`[data-buy="${id}"]`)!.onclick = () => {
        if (!game.buyUpgrade(id)) return;
        cue(true);
        render();
        (
          grid.querySelector<HTMLButtonElement>(`[data-buy="${id}"]:enabled`) ??
          dialog.querySelector("button")
        )?.focus();
      };
    }
    document.querySelectorAll("[data-balance]").forEach((el) => (el.textContent = String(legacy.balance)));
  }
  dialog.querySelector("button")!.onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  render();
  dialog.showModal();
}

export function manuscript(game: Game, selected: typeof upgrades[number], bought = false) {
  const { legacy } = game;
  const rank = legacy.levels[selected];
  const cost = economy.prices[rank];
  const { name, step, unit } = economy.upgrades[selected];
  const value = legacy.bonus(selected);
  const missing = (cost ?? 0) - legacy.balance;
  const rows = upgrades.map(id => {
    const level = legacy.levels[id];
    return `<button class="book-control" data-upgrade="${id}" aria-pressed="${id === selected}">
      ${passiveArtwork(id)}<span>${economy.upgrades[id].name}
      <small aria-label="Nivel ${level} de ${economy.prices.length}">${economy.prices.map((_, i) => i < level ? "◆" : "◇").join(" ")}</small></span></button>`;
  }).join("");
  return [`<section class="selector-page codex-index"><div class="manuscript-list">${rows}</div></section>`,
    `<section class="selector-page codex-detail manuscript-entry" aria-live="polite">
      <h2>${name}</h2>
      <div class="inscription">${passiveArtwork(selected)}${bought ? '<b>Grabada</b>' : ""}</div>
      <p>${selected === "knockback" ? "Solo afecta al Peregrino. Aumenta el empuje de Página en blanco." : "Para todos los personajes desde la próxima partida."}</p>
      <dl class="book-stats"><div><dt>Actual</dt><dd>+${value}${unit}</dd></div>
      ${cost ? `<div><dt>Siguiente nivel</dt><dd>+${value+step}${unit}</dd></div>` : ""}
      <div><dt><i class="seal-coin"></i> ${legacy.balance} sellos ${legacy.temporary ? "· Solo esta sesión" : ""}</dt>
      <dd>${cost ? "Coste · "+cost : "Nivel máximo"}</dd></div></dl>
      <button class="selector-primary" data-engrave ${!cost || missing>0 ? "disabled" : ""}>${!cost ? "Nivel máximo" : missing>0 ? "Faltan "+missing+" sellos" : "Grabar mejora"}</button>
    </section>`];
}
