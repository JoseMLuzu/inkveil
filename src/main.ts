import { preparePuppet } from "./puppet-view";
import { specialKey } from "./character-config";
import "./style.css";
import "./ink-hud.css";
import "./choices.css";
import "./book-menu.css";
import "./book-selector.css";
import "./chapter-select.css";
import "./book-sections.css";
import "./run-panel.css";
import "./legacy-shop.css";
import "./fusion-ritual.css";
import { Game } from "./model";
import { View } from "./render";
import { Input } from "./input";
import { C } from "./config";
import { UI } from "./ui";
import { Sound } from "./audio";
import { FixedClock } from "./loop";
import { OpeningIntro } from "./opening-intro";
import { InkTransition } from "./ink-transition";
import { preloadUpgradeArtwork } from "./weapon-art";
import { preloadPassiveArtwork } from "./passive-art";
import { browserLegacy } from "./legacy";
const game = new Game(Math.random, browserLegacy());
try {
  const canvas = document.querySelector("canvas")!;
  canvas.tabIndex = -1;
  const view = new View(canvas);
  const ui = new UI(document.querySelector("#ui")!, game),
    sound = new Sound(ui.mix),
    clock = new FixedClock();
  const intro = new OpeningIntro(ui.root, () => sound.introImpact());
  const ink = new InkTransition(ui.root);
  ui.prepareArena = async (id, scenario) => {
    if (scenario === "jardin_de_tinta") view.enemyView.prepareGarden();
    const special = id === "el_borrado" ? view.tachadura : id === "la_cronista" ? view.narrative : undefined;
    await Promise.all([scenario === "teatro_marionetas" && preparePuppet(), view.archive.prepare(scenario), view.character.prepare(id), special?.prepare()]);
  };
  void ui.prepareArena().catch(() => {});
  void preloadUpgradeArtwork();
  void preloadPassiveArtwork();
  ui.navigate = async (change, options) => {
    const completed = await ink.run(change, options);
    if (completed && intro.active) intro.enableControls(true);
    else if (completed && game.state === "playing") canvas.focus({ preventScroll: true });
    return completed;
  };
  window.addEventListener("pagehide", (event) => {
    if (!event.persisted) {
      ink.dispose();
      view.relicView.dispose();
      view.character.dispose();
      view.blankPage.dispose();
      view.tachadura.dispose();
      view.narrative.dispose();
      view.specialAccents.dispose();
      view.fusions.dispose();
      view.advancedEffects.dispose();
      view.ink.dispose();
      view.rangedInk.dispose();
      view.bossView.dispose();
      view.enemyView.dispose();
      view.feedback.dispose();
      view.archive.dispose();
      view.pickupView.dispose();
      view.shadows.material.map?.dispose();
      sound.dispose();
    }
  });
  ui.low = view.low;
  view.quality(ui.low);
  ui.onQuality = () => view.quality(ui.low);
  // The first gesture also unlocks Web Audio on browsers that block autoplay.
  const unlockSound = (event: Event) => {
    if (event.target instanceof Element && event.target.closest(".title-sound")) return;
    ui.activateSound();
    sound.unlock();
  };
  window.addEventListener("pointerdown", unlockSound, true);
  window.addEventListener("keydown", unlockSound, true);
  window.addEventListener("touchend", unlockSound, true);
  document.addEventListener("visibilitychange", () => sound.visibility());
  ui.onMenuCue = confirm => sound.menu(confirm);
  ui.onPreview = weapon => sound.preview(weapon);
  ui.onSound = () => {
    sound.unlock();
    sound.applyMix();
  };
  ui.onRitualSound = phase => sound.fusionRitual(phase, game.fusionReveal);
  let pointer: { x: number; y: number } | undefined;
  let pad: Gamepad | undefined;
  let gamepadIndex: number | undefined;
  let padSpecial = false;
  let padDash = false;
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" && game.state === "playing")
      pointer = { x: event.clientX, y: event.clientY };
  });
  window.addEventListener("gamepadconnected", ({ gamepad }) => {
    if (gamepad.mapping === "standard" && gamepadIndex === undefined) gamepadIndex = gamepad.index;
  });
  window.addEventListener("gamepaddisconnected", ({ gamepad }) => {
    if (gamepad.index === gamepadIndex) gamepadIndex = undefined;
  });
  const stick = (offset: number) => {
    const x = pad?.axes[offset] ?? 0;
    const z = pad?.axes[offset + 1] ?? 0;
    return Math.hypot(x, z) > 0.25 ? { x, z } : undefined;
  };
  ui.specialAim = () => {
    const aim = stick(2);
    if (aim) return aim;
    const ground = pointer && view.groundAt(pointer.x, pointer.y);
    return ground && { x: ground.x - game.player.x, z: ground.z - game.player.z };
  };
  const input = new Input(
    (key) => {
      if (ink.busy) return;
      if (intro.active) {
        if (key === "Escape" || key === specialKey.code) intro.end();
        return;
      }
      if (game.state === "fusion-reveal") {
        if (key === "Escape") ui.finishRitual();
        return;
      }
      if (key === "KeyF") game.openFusion();
      if (key === "Escape") {
        if (game.closeFusion()) return;
        if (game.state === "playing") game.state = "paused";
        else if (game.state === "paused") game.state = "playing";
      }
      if (key === specialKey.code) game.burst(ui.specialAim());
      if (key === "ShiftLeft" || key === "ShiftRight") game.dash(movement());
      if (key === "F3") ui.debug = !ui.debug;
      if (/^Digit[1234]$/.test(key))
        ui.choose(Number(key.slice(-1)) - 1, game.choiceToken);
    },
    () => {
      pointer = undefined;
      ui.menuPreview?.clearInput();
      if (!intro.active && game.state === "playing") game.state = "paused";
    },
    () => ink.busy || intro.active || game.state === "playing",
  );
  const movement = () => {
    const axis = input.axis();
    return axis.x || axis.z ? axis : (stick(0) ?? axis);
  };
  ui.dashAxis = movement;
  ui.onArenaFocus = () => {
    input.keys.clear();
    canvas.focus({ preventScroll: true });
  };
  ui.onStart = (id = game.player.characterId, scenario = game.scenarioId) => {
    const fromTitle = game.state === "title";
    input.keys.clear();
    pointer = undefined;
    game.restart(undefined, id, scenario);
    ui.update();
    const focus = () => {
      if (!ink.busy) canvas.focus({ preventScroll: true });
    };
    if (fromTitle) intro.start(focus, !ink.busy);
    else focus();
  };
  let last = performance.now(),
    frames = 0,
    fpsStart = last,
    canInterpolate = false;
  function frame(now: number) {
    const elapsed = (now - last) / 1000;
    last = now;
    const opening = intro.active;
    if (opening && !ink.busy && !document.hidden) intro.update(elapsed);
    pad = gamepadIndex === undefined ? undefined : (navigator.getGamepads()[gamepadIndex] ?? undefined);
    const specialPressed = !!pad?.buttons[2]?.pressed;
    const dashPressed = !!pad?.buttons[0]?.pressed;
    if (game.state === "playing" && !opening && !ink.busy) {
      if (specialPressed && !padSpecial) game.burst(stick(2));
      if (dashPressed && !padDash) game.dash(movement());
      const steps = clock.advance(elapsed, () =>
        game.step(C.step, movement(), view.groundView),
      );
      canInterpolate ||= steps > 0;
    } else {
      clock.accumulator = 0;
      canInterpolate = false;
    }
    padSpecial = specialPressed;
    padDash = dashPressed;
    const choosing = game.state === "cards" || game.state === "fusion";
    // Keep the last arena frame behind the choices and redraw if its canvas was resized.
    if (!choosing || view.needsRedraw) {
      view.draw(
        game,
        canInterpolate ? clock.alpha : 1,
        intro.reveal,
        ui.auraEnabled,
        ui.ritualFraming,
      );
    }
    intro.draw(view.camera, game.player);
    ui.update();
    if (game.state === "title" && !ink.busy && !document.hidden)
      ui.menuPreview?.update(elapsed);
    if (game.state === "fusion-reveal") {
      const point = view.ritualPosition();
      ui.advanceRitual(document.hidden ? 0 : Math.min(elapsed, .06), point.x, point.y);
    }
    sound.update(game, intro.active);
    if (!document.hidden) ink.update(elapsed);
    frames++;
    if (now - fpsStart >= 1000) {
      ui.fps = (frames * 1000) / (now - fpsStart);
      frames = 0;
      fpsStart = now;
    }
    requestAnimationFrame(frame);
  }
  frame(last);
} catch (error) {
  console.error(error);
  document.querySelector("#ui")!.innerHTML =
    '<section class="overlay"><div class="panel"><h1>El Archivo necesita WebGL</h1><p>No se pudo iniciar el renderizado 3D. Activa la aceleración gráfica en tu navegador y vuelve a abrir el juego.</p></div></section>';
}
