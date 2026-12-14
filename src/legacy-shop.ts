import { economy, upgrades } from "./legacy";
import type { Game } from "./model";
import { passiveArtwork } from "./passive-art";

export function shopButton(balance: number) {
  return `<button type="button" class="legacy-open" data-shop aria-haspopup="dialog"><i class="seal-coin" aria-hidden="true"></i><b data-balance>${balance}</b> Mejoras</button>`;
}

export function openShop(game: Game, cue: (confirm: boolean) => void) {
  const dialog = document.createElement("dialog");
  const { legacy } = game;
  dialog.className = "legacy-shop";
  dialog.setAttribute("aria-labelledby", "legacy-title");
  dialog.innerHTML = `<header><h2 id="legacy-title">Mejoras permanentes</h2>
    <button type="button" aria-label="Cerrar" autofocus>×</button></header>
    <p>Recoge sellos de tinta y consérvalos al ganar o perder. Las mejoras se aplican a todos los personajes desde la próxima partida.</p>
    <div class="legacy-wallet" role="status"></div><div class="legacy-grid"></div>`;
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
