import "./style.css";
import "./ink-hud.css";
import "./book-menu.css";
import "./book-selector.css";
import "./run-panel.css";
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
const game = new Game();
try {
  const canvas = document.querySelector("canvas")!;
  canvas.tabIndex = -1;
  const view = new View(canvas);
  const ui = new UI(document.querySelector("#ui")!, game),
    sound = new Sound(),
    clock = new FixedClock();
  const intro = new OpeningIntro(ui.root, () => sound.introImpact());
  const ink = new InkTransition(ui.root);
  ui.prepareArena = async () => {
    await Promise.all([view.archive.prepare(), view.character.prepare()]);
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
      view.character.dispose();
      view.blankPage.dispose();
      view.tachadura.dispose();
      view.narrative.dispose();
      view.specialAccents.dispose();
      view.fusions.dispose();
      view.advancedEffects.dispose();
      view.ink.dispose();
      view.rangedInk.dispose();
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
  ui.onSound = () => sound.toggle();
  ui.onRitualSound = (phase) => sound.fusionRitual(phase);
  const input = new Input(
    (key) => {
      if (ink.busy) return;
      if (intro.active) {
        if (key === "Escape" || key === "Space") intro.end();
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
      if (key === "Space") game.burst();
      if (key === "ShiftLeft" || key === "ShiftRight") game.dash(input.axis());
      if (key === "F3") ui.debug = !ui.debug;
      if (/^Digit[123]$/.test(key))
        ui.choose(Number(key.slice(-1)) - 1, game.choiceToken);
    },
    () => {
      if (game.state === "playing") game.state = "paused";
    },
    () => ink.busy || intro.active || game.state === "playing",
  );
  ui.onArenaFocus = () => {
    input.keys.clear();
    canvas.focus({ preventScroll: true });
  };
  ui.onStart = () => {
    const start = () => {
      input.keys.clear();
      game.restart();
      ui.update();
      if (!ink.busy) canvas.focus({ preventScroll: true });
    };
    if (game.state === "title") intro.start(start, !ink.busy);
    else start();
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
    if (game.state === "playing" && !opening && !ink.busy) {
      const steps = clock.advance(elapsed, () =>
        game.step(C.step, input.axis()),
      );
      canInterpolate ||= steps > 0;
    } else {
      clock.accumulator = 0;
      canInterpolate = false;
    }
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
    intro.draw(view.camera);
    ui.update();
    if (game.state === "fusion-reveal") {
      const point = view.ritualPosition();
      ui.advanceRitual(document.hidden ? 0 : Math.min(elapsed, .06), point.x, point.y);
    }
    sound.update(game);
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
