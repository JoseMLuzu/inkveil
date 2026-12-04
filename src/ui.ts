import { FusionRitual, type RitualSound } from "./fusion-ritual";
import { fusionIds } from "./fusion-config";
import { hudLoadout, hudPassives, inkHud, upgradeCard } from "./ink-hud";
import type { InkTransitionOptions } from "./ink-transition";
import { mountBookMenu } from "./book-menu";
import { runPanel } from "./run-panel";
import type { Game } from "./model";
import {
  weapons,
  canFuse,
  passives,
  xpNeeded,
  type WeaponId,
} from "./progression";
import { C, P } from "./config";
export const clock = (t: number) =>
  `${Math.floor(t / 60)
    .toString()
    .padStart(2, "0")}:${Math.floor(t % 60)
    .toString()
    .padStart(2, "0")}`;
export class UI {
  root: HTMLElement;
  signature = "";
  debug = false;
  fps = 0;
  low = false;
  auraEnabled = true;
  soundEnabled = false;
  lastChoiceAt = -Infinity;
  private loadoutSignature = "";
  private ritual?: FusionRitual;
  onSound = () => {};
  onRitualSound = (_phase: RitualSound) => {};
  onRitualFinished = () => {};
  onQuality = () => {};
  prepareArena = async () => {};
  navigate = async (change: () => void, options?: InkTransitionOptions) => {
    await options?.prepare?.();
    change();
    return true;
  };
  onStart = (weapon: WeaponId) => this.g.restart(weapon);
  constructor(
    root: HTMLElement,
    public g: Game,
  ) {
    this.root = root;
    root.innerHTML = inkHud;
    root.querySelector("#pause")!.addEventListener("click", () => {
      if (g.state === "playing") g.state = "paused";
      this.update();
    });
    root.querySelector("#settings")!.addEventListener("click", () => {
      if (g.state !== "playing") return;
      g.state = "paused";
      this.update();
      const settings = root.querySelector<HTMLDetailsElement>("#pause-settings")!;
      settings.open = true;
      settings.querySelector("summary")?.focus();
    });
    root.querySelector("#sound")!.addEventListener("click", () => this.toggleSound());
    root.querySelector("#burst-button")!.addEventListener("click", () => {
      g.burst();
      this.update();
    });
    root.querySelector("#fusion-button")!.addEventListener("click", () => {
      g.openFusion();
      this.update();
    });
    this.syncSound();
  }

  private syncSound() {
    const button = this.root.querySelector<HTMLButtonElement>("#sound")!;
    button.setAttribute("aria-pressed", String(this.soundEnabled));
    button.title = this.soundEnabled ? "Desactivar sonido" : "Activar sonido";
  }

  toggleSound() {
    this.soundEnabled = !this.soundEnabled;
    this.onSound();
    this.syncSound();
  }

  toggleQuality() {
    this.low = !this.low;
    this.onQuality();
  }

  private syncMeter(id: string, value: number, max: number) {
    const meter = this.root.querySelector(`#${id}-meter`)!;
    const rounded = String(Math.min(max, Math.max(0, Math.round(value))));
    if (meter.getAttribute("aria-valuenow") !== rounded) meter.setAttribute("aria-valuenow", rounded);
    if (meter.getAttribute("aria-valuemax") !== String(max)) meter.setAttribute("aria-valuemax", String(max));
  }

  bindAuraButton(button: HTMLButtonElement) {
    const sync = () => {
      button.textContent = `Aura de tinta: ${this.auraEnabled ? "sí" : "no"}`;
      button.setAttribute("aria-label", "Aura de tinta");
      button.setAttribute("aria-pressed", String(this.auraEnabled));
    };
    button.addEventListener("click", () => {
      this.auraEnabled = !this.auraEnabled;
      sync();
    });
    sync();
  }

  get ritualFraming() {
    return this.ritual?.framing ?? 0;
  }

  advanceRitual(dt: number, x: number, y: number) {
    if (this.ritual?.advance(dt, x, y)) this.finishRitual();
  }

  finishRitual() {
    if (!this.g.finishFusion()) return;
    this.onRitualFinished();
    this.update();
  }

  choose(index: number, token = this.g.choiceToken) {
    // Keep the second click of a double-click from selecting the next level-up card.
    const now = performance.now();
    if (now - this.lastChoiceAt < 250) return false;
    if (!this.g.choose(index, token)) return false;
    this.lastChoiceAt = now;
    this.update();
    return true;
  }
  evolutionRequirements() {
    return (Object.entries(weapons) as [WeaponId, typeof weapons.spark][])
      .flatMap(([id, w]) =>
        w.passive
          ? [
              `${w.evolution}: ${w.name} ${this.g.build.weapons[id] ?? 0}/${w.max} + ${passives[w.passive].name} ${this.g.build.passives[w.passive] ?? 0}/${P.evolutionLevel}${this.g.build.evolved.includes(id) ? " · Evolucionada" : ""}`,
            ]
          : [],
      )
      .join("<br>");
  }
  text(id: string, value: string) {
    const e = this.root.querySelector("#" + id)!;
    if (e.textContent !== value) e.textContent = value;
  }
  fill(id: string, value: number) {
    (this.root.querySelector("#" + id) as HTMLElement).style.width =
      `${Math.max(0, Math.min(100, value))}%`;
  }
  update() {
    const g = this.g,
      p = g.player;
    this.text("clock", clock(g.time));
    this.text("arena-caption", g.practice ? "Partida de prueba" : "El Archivo Olvidado");
    this.fill("time-fill", (g.time / C.duration) * 100);
    this.text("hp-text", `${Math.ceil(p.hp)} / ${p.maxHp}`);
    this.fill("hp", (p.hp / p.maxHp) * 100);
    this.root.querySelector(".resources")!.classList.toggle("critical", p.hp > 0 && p.hp <= p.maxHp * .27);
    this.text("flame-text", `${Math.round(p.flame)} / 100`);
    this.fill("flame", p.flame);
    this.syncMeter("hp", p.hp, p.maxHp);
    this.syncMeter("flame", p.flame, 100);
    this.text(
      "ailment",
      g.bleedTicks
        ? `Sangrado de tinta · ${g.bleedTicks} pulsos`
        : g.puddleContact > 0
          ? "Charco corrosivo · Sal del círculo"
          : "",
    );
    const needed = xpNeeded(g.level);
    this.text("level", `NV. ${g.level}`);
    this.fill("xp", (g.xp / needed) * 100);
    this.syncMeter("xp", g.xp, needed);
    this.text("xp-text", `${g.xp} / ${needed} EXP`);
    this.text("kills", `${g.kills} derrotados`);
    const cooldown = g.burstCooldown;
    const ready = cooldown <= 0 && p.flame >= C.burstCost;
    const burstButton = this.root.querySelector<HTMLButtonElement>("#burst-button")!;
    if (burstButton.disabled === ready) burstButton.disabled = !ready;
    this.text(
      "burst",
      cooldown > 0
        ? `Recarga · ${cooldown.toFixed(1)} s`
        : `${ready ? "Lista" : "Requiere"} · ${C.burstCost} tinta`,
    );

    const loadout = JSON.stringify(g.build);
    if (this.loadoutSignature !== loadout) {
      this.loadoutSignature = loadout;
      this.root.querySelector("#inventory")!.innerHTML = hudLoadout(g);
      this.root.querySelector("#passive-items")!.innerHTML = hudPassives(g);
    }
    const fusion = this.root.querySelector<HTMLButtonElement>("#fusion-button")!;
    fusion.hidden = !g.manuscript;
    if (g.manuscript) {
      const canChoose = fusionIds.some((id) => canFuse(g.build, id));
      fusion.disabled = !canChoose;
      fusion.title = canChoose ? "Abrir fusiones con F" : "Equipa dos armas compatibles al nivel 5";
      this.text("fusion-button", canChoose ? "Fusionar [F]" : "Manuscrito de fusión");
    }
    const boss = g.enemies.find((e) => e.kind === 4);
    const bossNode = this.root.querySelector<HTMLElement>("#boss")!;
    bossNode.hidden = !boss;
    if (boss) {
      this.fill("boss-health", (boss.hp / boss.maxHp) * 100);
      this.syncMeter("boss", boss.hp, boss.maxHp);
    }
    this.text(
      "notice",
      g.bossEnteredAt !== undefined && g.time - g.bossEnteredAt < 3
        ? "El Devorador del Alba rasga la página"
        : g.time >= C.bossAt - 6 && !g.bossSpawned
          ? "Las letras empiezan a desprenderse…"
          : g.time >= C.duration && boss
            ? "El alba espera. Disipa al Devorador."
            : "",
    );
    const debug = this.root.querySelector<HTMLPreElement>("#debug")!;
    debug.hidden = !this.debug;
    if (this.debug)
      debug.textContent = `${this.fps.toFixed(0)} FPS (ventana 1 s)\nEnemigos ${g.enemies.length}/${C.enemyCap}\nProyectiles ${g.shots.length}/${C.shotCap}\nFlechas ${g.rangedInk.arrows.length} · Discos ${g.rangedInk.discs.length}\nObjetos ${g.pickups.length}/${C.pickupCap}\nEfectos ${g.effects.length}\nPaso fijo ${(C.step * 1000).toFixed(2)} ms`;
    const sig = g.state + ":" + g.choiceToken;
    if (sig === this.signature) return;
    this.signature = sig;
    const overlay = this.root.querySelector<HTMLElement>("#overlay")!;
    this.root.dataset.screen = g.state;
    this.ritual = undefined;
    for (const selector of [".hud-top", ".hud-bottom"])
      this.root.querySelector<HTMLElement>(selector)!.inert = g.state !== "playing";

    if (g.state === "title") {
      mountBookMenu(overlay, this);
      return;
    }
    if (g.state === "playing") {
      overlay.innerHTML = "";
      return;
    }
    if (g.state === "fusion-reveal" && g.fusionReveal) {
      this.ritual = new FusionRitual(overlay, g.fusionReveal, () => this.finishRitual(), this.onRitualSound);
      return;
    }
    if (g.state === "cards" || g.state === "fusion") {
      const fusing = g.state === "fusion";
      const token = g.choiceToken;
      overlay.innerHTML = `<section class="overlay upgrade-overlay" role="dialog" aria-modal="true" aria-labelledby="upgrade-title"><div class="selection">
        <span class="selection-ornament" aria-hidden="true">◇</span>
        <h1 id="upgrade-title">${fusing ? "Manuscrito de fusión" : "Escribe tu siguiente trazo"}</h1>
        <p class="selection-state">${fusing ? "Elige qué armas fusionar" : `Nivel ${g.level} · Partida en pausa${g.pending > 1 ? " · " + g.pending + " elecciones pendientes" : ""}`}</p>
        <div class="cards">${g.cards.map((card, index) => upgradeCard(card, index, g)).join("")}</div>
        ${fusing ? '<p class="fusion-note">La fusión reemplaza las dos armas y ocupa un espacio.</p><button type="button" class="fusion-later">Más tarde <kbd>Esc</kbd></button>' : `<details><summary>Ver requisitos de evolución</summary><p>${this.evolutionRequirements()}</p></details>`}
        <p class="hint">Selecciona con ratón o teclas <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd></p>
      </div></section>`;
      overlay
        .querySelectorAll<HTMLButtonElement>("[data-choice]")
        .forEach((b) =>
          b.addEventListener("click", () => {
            this.choose(Number(b.dataset.choice), token);
            this.update();
          }),
        );
      overlay.querySelector(".fusion-later")?.addEventListener("click", () => {
        g.closeFusion();
        this.update();
        this.root.querySelector<HTMLButtonElement>("#fusion-button")?.focus({ preventScroll: true });
      });
      (overlay.querySelector(".card") as HTMLElement | null)?.focus({
        preventScroll: true,
      });
      return;
    }
    overlay.innerHTML = runPanel(g, clock(g.time), this.evolutionRequirements());
    overlay.querySelector("[data-return-menu]")?.addEventListener("click", async () => {
      const changed = await this.navigate(() => {
        g.state = "title";
        this.update();
      });
      if (changed) this.root.querySelector<HTMLElement>(".book-open-story")?.focus({ preventScroll: true });
    });
    const soundButton = overlay.querySelector<HTMLButtonElement>("[data-pause-sound]");
    const qualityButton = overlay.querySelector<HTMLButtonElement>("[data-pause-quality]");
    if (soundButton && qualityButton) {
      const sync = () => {
        soundButton.textContent = this.soundEnabled ? "Sonido activado" : "Sonido desactivado";
        qualityButton.textContent = this.low ? "Efectos reducidos" : "Efectos altos";
        soundButton.setAttribute("aria-pressed", String(this.soundEnabled));
        qualityButton.setAttribute("aria-pressed", String(!this.low));
      };
      soundButton.onclick = () => { this.toggleSound(); sync(); };
      qualityButton.onclick = () => { this.toggleQuality(); sync(); };
      sync();
    }
    const auraButton = overlay.querySelector<HTMLButtonElement>("[data-aura]");
    if (auraButton) this.bindAuraButton(auraButton);
    overlay.querySelector("#start")!.addEventListener(
      "click",
      () => {
        if (g.state === "paused") g.state = "playing";
        else {
          g.practice = overlay.querySelector<HTMLSelectElement>("[data-practice]")!.value;
          this.onStart(overlay.querySelector<HTMLSelectElement>("#starter")!.value as WeaponId);
        }
        this.update();
      },
      { once: true },
    );
    (overlay.querySelector("#start") as HTMLElement | null)?.focus({
      preventScroll: true,
    });
  }
}
