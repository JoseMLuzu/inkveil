import { readMix, saveMix } from "./audio-settings";
import type { InkWeaponId } from "./ink-config";
import { specialIcons } from "./hud-icons";
import { openShop } from "./legacy-shop";
import { BossSignature } from "./boss-signature";
import { techniques } from "./boss-config";
import { bosses } from "./boss-motion";
import { specialKey, ultimateCharge, type CharacterId } from "./character-config";
import type { Point } from "./player-abilities";
import { FusionRitual, type RitualSound } from "./fusion-ritual";
import { prepareCardArtwork } from "./card-art";
import type { mountCharacterPreview } from "./character-preview";
import { relicSlots, relicFusionLabel, relicRequirements, recipes, canCombine } from "./relics";
import { fusionIds, fusionLevel, fusionRequirements } from "./fusion-config";
import { hudLoadout, hudRelics, hudPortraits, inkHud, upgradeCard } from "./ink-hud";
import type { InkTransitionOptions } from "./ink-transition";
import { mountBookMenu } from "./book-menu";
import { TitleRotation, titleSessionStorage } from "./title-rotation";
import { runPanel } from "./run-panel";
import type { Game } from "./model";
import { canFuse, xpNeeded, weaponSlots } from "./progression";
import { C } from "./config";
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
  readonly mix = readMix();
  soundEnabled = false;
  onPreview = (_weapon: InkWeaponId) => {};
  lastChoiceAt = -Infinity;
  private loadoutSignature = "";
  private relicLevels: Game["build"]["relics"] = {};
  private ritual?: FusionRitual;
  onMenuCue = (_confirm: boolean) => {};
  onSound = () => {};
  onRitualSound = (_phase: RitualSound) => {};
  onArenaFocus = () => {};
  onQuality = () => {};
  prepareArena = async (_id?: CharacterId, _scenario?: Game["scenarioId"]) => {};
  dashAxis: () => Point | undefined = () => undefined;
  specialAim: () => Point | undefined = () => undefined;
  private readonly signatureArt: BossSignature;
  readonly titleRotation = new TitleRotation(titleSessionStorage());
  private hudCharacter?: CharacterId;
  menuPreview?: ReturnType<typeof mountCharacterPreview>;
  navigate = async (change: () => void, options?: InkTransitionOptions) => {
    await options?.prepare?.();
    change();
    return true;
  };
  onStart = (id = this.g.player.characterId, scenario = this.g.scenarioId) => this.g.restart(undefined, id, scenario);
  constructor(
    root: HTMLElement,
    public g: Game,
  ) {
    this.root = root;
    prepareCardArtwork(root);
    root.innerHTML = inkHud;
    root.addEventListener("click", event => {
      if (event.target instanceof Element && event.target.closest("[data-shop]") && !event.target.closest(".book-menu"))
        openShop(g, this.onMenuCue);
    });
    this.signatureArt = new BossSignature(root.querySelector<HTMLElement>("#boss-signature")!);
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
    root.querySelector("#dash-button")!.addEventListener("click", () => {
      g.dash(this.dashAxis());
      this.update();
    });
    root.querySelector("#burst-button")!.addEventListener("click", () => {
      g.burst(this.specialAim());
      this.update();
    });
    root.querySelector("#fusion-button")!.addEventListener("click", () => {
      g.openFusion();
      this.update();
    });
    root.addEventListener("input", event => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement)) return;
      const channel = input.dataset.volume;
      if (channel !== "music" && channel !== "effects") return;
      this.mix[channel] = input.valueAsNumber;
      input.parentElement!.querySelector("output")!.textContent = input.value + " %";
      saveMix(this.mix);
      this.onSound();
    });
    root.addEventListener("change", event => {
      if (event.target instanceof HTMLInputElement && event.target.dataset.volume === "effects")
        this.onMenuCue(true);
    });
    this.syncSound();
  }

  activateSound() {
    if (!this.mix.enabled || this.soundEnabled) return;
    this.soundEnabled = true;
    this.root.querySelector(".title-sound")?.setAttribute("aria-pressed", "true");
    this.syncSound();
  }

  private syncSound() {
    const button = this.root.querySelector<HTMLButtonElement>("#sound")!;
    button.setAttribute("aria-pressed", String(this.soundEnabled));
    button.title = this.soundEnabled ? "Desactivar sonido" : "Activar sonido";
  }

  toggleSound() {
    this.mix.enabled = this.soundEnabled = !this.soundEnabled;
    saveMix(this.mix);
    this.onSound();
    if (this.soundEnabled) this.onMenuCue(true);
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
    this.update();
  }

  choose(index: number, token = this.g.choiceToken) {
    // Keep the second click of a double-click from selecting the next level-up card.
    const now = performance.now();
    if (now - this.lastChoiceAt < 250) return false;
    const relicFusion = this.g.state === "fusion" && this.g.cards[index]?.relic !== undefined;
    if (!this.g.choose(index, token)) return false;
    if (relicFusion) this.onRitualSound("reveal");
    else this.onMenuCue(true);
    this.lastChoiceAt = now;
    this.update();
    return true;
  }
  text(id: string, value: string) {
    const e = this.root.querySelector("#" + id)!;
    if (e.textContent !== value) e.textContent = value;
  }
  fill(id: string, value: number) {
    (this.root.querySelector("#" + id) as HTMLElement).style.width =
      `${Math.max(0, Math.min(100, value))}%`;
  }
  private ring(id: string, fraction: number) {
    const element = this.root.querySelector<HTMLElement>("#" + id)!;
    const fill = Math.round(Math.max(0, Math.min(1, fraction)) * 100) + "%";
    if (element.style.getPropertyValue("--fill") !== fill) element.style.setProperty("--fill", fill);
  }

  update() {
    const g = this.g,
      p = g.player;
    this.text("clock", clock(g.time));
    const caption = g.practice ? "Partida de prueba" : g.scenario.name;
    this.text("arena-caption", caption);
    const clockPanel = this.root.querySelector<HTMLElement>(".night")!;
    if (clockPanel.title !== caption) clockPanel.title = caption;
    this.fill("time-fill", (g.time / C.duration) * 100);
    this.text("hp-text", `${Math.ceil(p.hp)} / ${p.maxHp}`);
    this.text("shield", g.relic.shield ? "◈ " + Math.ceil(g.relic.shield) : "");
    this.fill("hp", (p.hp / p.maxHp) * 100);
    this.root.querySelector(".resources")!.classList.toggle("critical", p.hp > 0 && p.hp <= p.maxHp * .27);
    this.text("coins", g.practice ? "Prueba" : String(Math.floor(g.coins)));
    this.syncMeter("hp", p.hp, p.maxHp);
    this.text(
      "ailment",
      g.garden.slow < 1 ? "Rastro marchito · −25 % de velocidad" : g.bleedTicks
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
    this.text("kills", String(g.kills));
    const dash = g.abilities.dashProgress(g.time);
    this.ring("dash-button", dash);
    const dashButton = this.root.querySelector<HTMLButtonElement>("#dash-button")!;
    const canDash = g.abilities.canDash(g);
    if (dashButton.disabled === canDash) dashButton.disabled = !canDash;
    const cooldown = g.burstCooldown;
    const special = g.character.special;
    const ready = g.burstReady();
    const enabled = g.state === "playing" && ready;
    const burstButton = this.root.querySelector<HTMLButtonElement>("#burst-button")!;
    if (this.hudCharacter !== p.characterId) {
      this.hudCharacter = p.characterId;
      this.root.querySelector("#special-icon")!.innerHTML = specialIcons[p.characterId];
      this.text("burst-name", special.name);
      burstButton.setAttribute("aria-label", `${special.name} (${specialKey.label})`);
      burstButton.title = special.type === "cooldown"
        ? `${special.name} · ${special.cooldown} s`
        : `${special.name} · Derrota enemigos para cargar la definitiva`;
      this.root.querySelector<HTMLElement>("#ultimate-meter")!.hidden = special.type !== "ultimate";
      const image = this.root.querySelector<HTMLImageElement>("#hud-character-image")!;
      image.src = hudPortraits[p.characterId];
      image.parentElement!.dataset.character = p.characterId;
    }
    if (burstButton.disabled === enabled) burstButton.disabled = !enabled;
    if (special.type === "ultimate") {
      const charge = g.ultimateCharge;
      const displayedCharge = Math.floor(charge);
      const casting = g.abilities.tachadura || g.abilities.narrativeField || g.route.cast;
      const status = ready ? "ready" : casting ? "casting" : "ink";
      if (burstButton.dataset.status !== status) burstButton.dataset.status = status;
      this.ring("burst-button", charge / ultimateCharge.max);
      this.syncMeter("ultimate", charge, ultimateCharge.max);
      this.text("burst", ready ? "Lista" :
        casting ? "En curso" : charge >= ultimateCharge.max && p.characterId === "el_cartografo" && !g.abilities.dashActive(g.time) ? "Sin objetivo" : `${displayedCharge} / ${ultimateCharge.max}`);
    } else {
      this.ring("burst-button", 1 - cooldown / special.cooldown);
      const status = cooldown > 1e-7 ? "cooldown" : ready ? "ready" : "blocked";
      if (burstButton.dataset.status !== status) burstButton.dataset.status = status;
      this.text("burst",
        status === "cooldown" ? `${cooldown.toFixed(1)} s` :
        status === "ready" ? "Lista" : "No disponible",
      );
    }

    const loadout = JSON.stringify(g.build);
    if (this.loadoutSignature !== loadout) {
      this.loadoutSignature = loadout;
      this.root.querySelector("#inventory")!.innerHTML = hudLoadout(g) +
        '<span class="empty-slot" aria-hidden="true"></span>'.repeat(Math.max(0, 3 - weaponSlots(g.build)));
      this.root.querySelector("#passive-items")!.innerHTML = hudRelics(g, this.relicLevels) +
        '<span class="empty-slot" aria-hidden="true"></span>'.repeat(Math.max(0, relicSlots - Object.keys(g.build.relics ?? {}).length));
      this.relicLevels = { ...g.build.relics };
    }
    const fusion = this.root.querySelector<HTMLButtonElement>("#fusion-button")!;
    const relicReady = recipes.some(r=>canCombine(g.build,r.id));
    fusion.hidden = !g.manuscript && !relicReady;
    if (!fusion.hidden) {
      const canChoose = relicReady || fusionIds.some((id) => canFuse(g.build, id));
      fusion.disabled = !canChoose;
      fusion.title = canChoose ? "Abrir fusiones con F" : `Equipa dos armas compatibles al nivel ${fusionLevel}`;
      this.text("fusion-button", canChoose ? "Fusionar [F]" : "Manuscrito de fusión");
    }
    const boss = g.enemies.find((e) => e.kind === 4);
    const bossName = bosses[g.scenarioId].name;
    const bossNode = this.root.querySelector<HTMLElement>("#boss")!;
    bossNode.hidden = !boss;
    if (boss) {
      const cast = g.bossAttacks.cast;
      const puppet = g.bossAttacks.puppet;
      const attack = cast ? techniques[cast.id].name : puppet.falling ? "Sin hilos" : puppet.cast?.clip.nombre;
      this.text("boss-name", attack ? `${bossName} · ${attack}` : bossName);
      this.fill("boss-health", (boss.hp / boss.maxHp) * 100);
      this.syncMeter("boss", boss.hp, boss.maxHp);
    }
    const signing = this.signatureArt.draw(g, this.low);
    this.text(
      "notice",
      !signing && !g.bossSketch && g.time >= C.bossAt - 6 && !g.bossSpawned
        ? g.scenarioId === "teatro_marionetas" ? "Los hilos empiezan a tensarse…" : "Las letras empiezan a desprenderse…"
        : g.time >= C.duration && boss
          ? `El alba espera. ${bossName} sigue en pie.`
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
    const previousScreen = this.root.dataset.screen;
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
      this.menuPreview = undefined;
      if (previousScreen === "cards" || previousScreen === "fusion" || previousScreen === "fusion-reveal")
        this.onArenaFocus();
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
        <h1 id="upgrade-title">${fusing ? g.cards.every(c=>c.relic!==undefined) ? "El Relicario" : "Fusiones" : "Escribe tu siguiente trazo"}</h1>
        ${!fusing && g.pending > 1 ? `<p class="selection-state">${g.pending} elecciones pendientes</p>` : ""}
        <div class="cards">${g.cards.map((card, index) => upgradeCard(card, index, g)).join("")}</div>
        ${fusing ? '<p class="fusion-note">La fusión consume ambas piezas y libera un espacio. Las reliquias se fusionan gratis.</p><button type="button" class="fusion-later">Más tarde <kbd>Esc</kbd></button>' : `<details><summary>Ver requisitos de fusión</summary><p>${fusionRequirements}</p><p><b>Relicario · Dos piezas desde nivel ${relicFusionLabel} · Gratis</b><br>${relicRequirements.join("<br>")}</p></details>`}
      </div></section>`;
      const cards = Array.from(overlay.querySelectorAll<HTMLButtonElement>("[data-choice]"));
      let highlighted: HTMLButtonElement | undefined;
      const highlight = (card: HTMLButtonElement) => {
        if (highlighted === card) return;
        highlighted?.removeAttribute("data-highlighted");
        card.setAttribute("data-highlighted", "");
        highlighted = card;
      };
      cards.forEach((button, index) => {
        button.addEventListener("focus", () => highlight(button));
        button.addEventListener("pointerenter", () => highlight(button));
        button.addEventListener("click", () => this.choose(index, token));
        button.addEventListener("keydown", (event) => {
          const direction = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1
            : event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : 0;
          if (!direction || event.altKey || event.metaKey || event.ctrlKey) return;
          event.preventDefault();
          cards[(index + direction + cards.length) % cards.length].focus();
        });
      });
      overlay.querySelector(".fusion-later")?.addEventListener("click", () => {
        g.closeFusion();
        this.update();
      });
      cards[0]?.focus({ preventScroll: true });
      return;
    }
    overlay.innerHTML = runPanel(g, clock(g.time), this.mix);
    overlay.querySelector("[data-return-menu]")?.addEventListener("click", async () => {
      const changed = await this.navigate(() => {
        g.leaveRun();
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
          g.practice = overlay.querySelector<HTMLSelectElement>("[data-practice]")?.value ?? "";
          this.onStart();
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
