import { clamp } from "./config";
import { fusionPortrait } from "./fusion-art";
import { fusionLevel, fusionRecipes, type FusionId } from "./fusion-config";
import { weapons } from "./progression";
import { weaponArtwork } from "./weapon-art";

const mergeAt = 1.26;
const revealAt = 1.98;
const demoAt = 2.42;
const duration = 4.55;
const showcaseFrames = [0, 0.15, 0.33, 0.47, 0.7, 0.98, 1.21];

export type RitualSound = "merge" | "reveal" | "showcase";

function stageMarks(id: FusionId) {
  if (id === "split_sentence")
    return Array.from({ length: 10 }, (_, index) => {
      const angle = index < 2 ? (index === 0 ? -0.42 : 0.31) : (index - 2) * Math.PI / 4;
      return `<i class="showcase-arrow${index < 2 ? " showcase-launch" : ""}" style="--turn:${angle}rad"></i>`;
    }).join("");
  if (id === "crossfire_script")
    return '<i class="showcase-slash" style="--turn:-.52rad"></i><i class="showcase-slash" style="--turn:.72rad"></i>';
  return "";
}

export class FusionRitual {
  private elapsed = 0;
  private readonly reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private readonly stage: HTMLElement;
  private readonly action: HTMLButtonElement;
  private readonly hero: HTMLElement;
  private readonly echo: HTMLElement;
  private lastFrame = -1;
  private lastEcho = -1;

  constructor(
    host: HTMLElement,
    id: FusionId,
    finish: () => void,
    private readonly sound: (phase: RitualSound) => void,
  ) {
    const recipe = fusionRecipes[id];
    const drops = Array.from({ length: 22 }, (_, index) => {
      const angle = index * 2.39996;
      const distance = 26 + (index % 6) * 5.5;
      const x = Math.cos(angle) * distance;
      const y = Math.sin(angle) * distance * .77;
      return `<i style="--x:${x.toFixed(2)}cqi;--y:${y.toFixed(2)}cqi;--angle:${angle.toFixed(3)}rad;--drop:${3 + (index % 5) * 2}px"></i>`;
    }).join("");
    host.innerHTML = `<section class="overlay ritual-overlay" role="dialog" aria-modal="true" aria-labelledby="ritual-name">
      <div class="ritual-stage" data-motion="${recipe.motion}" data-phase="${this.reduced ? "revealed" : "raise"}" style="--ritual-duration:${duration}s">
        <div class="ritual-footlight" aria-hidden="true"></div>
        <div class="ritual-table" aria-hidden="true">
          ${recipe.pair.map((base, index) => `<div class="ritual-ingredient ${index ? "ritual-right" : "ritual-left"}">
            <div class="ritual-source">${weaponArtwork(base, fusionLevel)}<span>${weapons[base].name}</span></div>
            <span class="ritual-ink"></span>
          </div>`).join("")}
          <div class="ritual-center"></div>
          <div class="ritual-aura"><i></i><b></b></div>
          <div class="ritual-drops">${drops}</div>
          <div class="ritual-art">
            <div class="ritual-art-echo">${fusionPortrait(id)}</div>
            <div class="ritual-art-hero">${fusionPortrait(id)}</div>
          </div>
          <div class="ritual-showcase">${stageMarks(id)}</div>
        </div>
        <div class="ritual-result">
          <span class="ritual-seal" aria-hidden="true">✦</span>
          <h1 id="ritual-name">${recipe.name}</h1>
          <p>${recipe.description}</p>
        </div>
        <button type="button" class="book-control ritual-continue">${this.reduced ? "Volver al combate" : "Saltar ritual"}</button>
      </div>
    </section>`;
    this.stage = host.querySelector<HTMLElement>(".ritual-stage")!;
    this.action = this.stage.querySelector<HTMLButtonElement>(".ritual-continue")!;
    this.hero = this.stage.querySelector<HTMLElement>(".ritual-art-hero .weapon-portrait")!;
    this.echo = this.stage.querySelector<HTMLElement>(".ritual-art-echo .weapon-portrait")!;
    this.action.addEventListener("click", finish);
    this.action.focus({ preventScroll: true });
    this.paint();
    if (this.reduced) this.sound("reveal");
  }

  get framing() {
    return this.reduced ? 0 : clamp(this.elapsed / .48, 0, 1) * clamp((duration - this.elapsed) / .4, 0, 1);
  }

  advance(dt: number, x: number, y: number) {
    this.stage.style.setProperty("--focus-x", `${x}px`);
    this.stage.style.setProperty("--focus-y", `${y}px`);
    if (this.reduced) return false;
    const previous = this.elapsed;
    this.elapsed = Math.min(duration, previous + dt);
    if (previous < mergeAt && this.elapsed >= mergeAt) {
      this.stage.dataset.phase = "merge";
      this.sound("merge");
    }
    if (previous < revealAt && this.elapsed >= revealAt) {
      this.stage.dataset.phase = "revealed";
      this.action.textContent = "Volver al combate";
      this.sound("reveal");
    }
    if (previous < demoAt && this.elapsed >= demoAt) this.sound("showcase");
    this.paint();
    return this.elapsed >= duration;
  }

  private paint() {
    this.stage.style.setProperty("--ritual-time", `${this.reduced ? demoAt - .06 : this.elapsed}s`);
    const age = this.elapsed - demoAt;
    let frame = 0;
    let echo = 0;
    let mix = 1;
    if (age >= 0 && age < showcaseFrames[6]) {
      frame = showcaseFrames.findIndex((time) => time > age);
      frame = Math.min(frame, 5);
      echo = frame - 1;
      mix = clamp((age - showcaseFrames[frame - 1]) / .07, 0, 1);
    } else if (age >= showcaseFrames[6] && age < showcaseFrames[6] + .15) {
      echo = 5;
      mix = clamp((age - showcaseFrames[6]) / .15, 0, 1);
    }
    this.stage.style.setProperty("--portrait-mix", String(mix));
    if (this.lastFrame !== frame) {
      this.lastFrame = frame;
      this.tile(this.hero, frame);
    }
    if (this.lastEcho !== echo) {
      this.lastEcho = echo;
      this.tile(this.echo, echo);
    }
  }

  private tile(art: HTMLElement, frame: number) {
    art.style.setProperty("--weapon-column", String(frame % 3));
    art.style.setProperty("--weapon-row", String(Math.floor(frame / 3)));
  }
}
