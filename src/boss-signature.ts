import { AI, C, clamp } from "./config";
import type { Game } from "./model";
import { bosses } from "./boss-motion";

// Local pen coordinates: ascenders at 0, lowercase at 17, baseline at 45.
// Each path is a separate pen movement, including crossbars and downstrokes.
const letters: Record<string, [number, ...string[]]> = {
  T: [36, "M-2 9Q1 1 13 3L39 2M22 4Q19 56 8 44M20 6L15 38"],
  E: [37, "M35 10C43 -6 2 -1 9 15Q12 22 28 20C-9 18 -6 54 26 44Q34 42 39 35", "M16 3Q2 11 15 18M12 25Q-4 42 16 45"],
  L: [36, "M1 25C29 23 34 -9 19 1C10 8 20 36 2 44C-4 47 0 39 8 40C22 42 32 52 42 39", "M18 4C10 13 19 33 8 40"],
  F: [37, "M-3 12C3 -4 33 8 40 0M23 4C15 21 26 45 6 46Q-3 46 1 38M5 26Q17 21 33 23", "M22 6C17 21 22 35 13 43"],
  M: [52, "M-3 45C12 44 8 1 16 2L26 43Q30 16 45 1C38 62 47 45 54 39", "M16 3L25 41M45 3Q39 43 47 44"],
  a: [27, "M21 24C14 5 -6 31 4 43Q12 50 21 27M22 18Q17 60 31 37", "M10 20Q-2 33 6 43M22 21L21 39"],
  c: [23, "M17 26C30 10 0 14 3 37Q5 53 26 37", "M11 19Q-1 29 6 41"],
  d: [28, "M21 24C14 5 -6 31 4 43Q12 50 21 27Q33 -6 25 0C19 6 13 65 32 37", "M10 20Q-2 33 6 43M24 9Q19 32 22 41"],
  e: [23, "M0 34Q23 30 18 20C12 11 -2 30 5 41Q11 51 27 37", "M10 20Q0 31 6 41"],
  h: [27, "M0 36C32 -9 3 -15 5 44C15 8 26 12 21 35Q19 52 31 37", "M7 8L5 43M20 20L21 40"],
  i: [13, "M1 25L6 18Q0 60 17 37", "M6 21L5 39M7 7L7 8"],
  l: [16, "M0 36C28 -6 6 -11 5 20Q2 58 20 37", "M7 8Q3 25 7 41"],
  n: [28, "M-2 29Q9 6 5 44C14 9 26 11 22 34Q19 53 32 37", "M6 22L5 42M21 21L22 39"],
  o: [26, "M17 18C3 12 -4 46 10 45C24 45 26 15 16 19C9 22 21 35 29 26", "M10 20Q-2 37 8 44"],
  r: [22, "M-2 29Q9 5 5 44Q9 18 20 18L18 25", "M6 21L5 42"],
  t: [17, "M9 7Q-2 65 21 37M-1 21L19 18", "M8 11L6 38"],
  u: [27, "M0 25L6 18C-3 61 17 46 22 18Q15 59 31 37", "M6 21L5 38M22 21L21 39"],
  " ": [18],
};

export function signatureTime(g: Pick<Game, "time" | "bossSketch" | "bossEnteredAt" | "bossDead">) {
  if (g.bossDead) return;
  const age = g.bossSketch ? Math.min(0, g.time - C.bossAt)
    : g.bossEnteredAt === undefined ? Infinity : g.time - g.bossEnteredAt;
  if (age < -AI.bossDrawing || age >= 1.1) return;
  return {
    ink: clamp((1 + age / AI.bossDrawing - .06) / .88, 0, 1),
    opacity: clamp((age + AI.bossDrawing) / .2, 0, 1) * clamp((1.1 - age) / .35, 0, 1),
  };
}

function lettering(name: string) {
  let width = 0, strokes = "";
  for (const char of name) {
    const glyph = letters[char];
    if (!glyph) return;
    const [advance, ...paths] = glyph;
    for (const [i, path] of paths.entries())
      strokes += `<path transform="translate(${width} 0)" stroke-width="${i ? 4.6 : 2.25}" d="${path}"/>`;
    width += advance;
  }
  return `<g transform="translate(${260-width/2} 27) skewX(-12)" stroke="#ffedc9">${strokes}</g>
    <path stroke="#c94b33" stroke-width="3.4" d="M120 89Q212 76 381 84Q340 84 329 88"/>
    <path stroke="#a83326" stroke-width="1.4" d="M160 90Q235 81 392 86"/>`;
}

export class BossSignature {
  private name = "";
  private paths: { path: SVGPathElement; start: number; length: number }[] = [];
  private total = 0;
  private reduced = matchMedia("(prefers-reduced-motion: reduce)");

  constructor(private host: HTMLElement) {}

  private prepare(name: string) {
    this.name = name;
    this.host.setAttribute("aria-label", name);
    const strokes = lettering(name);
    this.host.innerHTML = `<svg viewBox="0 0 500 110" aria-hidden="true">
      <g fill="#21151a">
        <path d="M12 34L65 26 28 25 151 16 95 15 407 9 373 14 471 14 452 20 497 18 471 29 484 30 464 39 481 48 466 58 489 64 460 74 477 79 412 84 463 86 371 94 422 95 195 100 225 96 37 101 66 94 12 93 43 84 23 80 40 75 14 69 28 60 6 51 36 45Z"/>
        <path d="M22 23L180 12 56 23ZM336 100L480 87 436 95ZM3 75L58 77 30 81Z"/>
        <circle cx="17" cy="42" r="3"/><circle cx="8" cy="37" r="1.5"/><circle cx="486" cy="73" r="4"/><circle cx="495" cy="69" r="2"/>
      </g>
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">${strokes ?? ""}</g>
    </svg>`;
    this.total = 0;
    this.paths = [];
    if (!strokes) {
      const text = document.createElement("strong");
      text.textContent = name;
      this.host.append(text);
      return;
    }
    for (const path of Array.from(this.host.querySelectorAll<SVGPathElement>("path[stroke-width]"))) {
      const length = path.getTotalLength();
      this.paths.push({ path, start: this.total, length });
      this.total += length;
      path.style.strokeDasharray = String(length);
    }
  }

  draw(g: Game, low: boolean) {
    const state = signatureTime(g);
    if (!state) {
      if (!this.host.hidden) this.host.hidden = true;
      return false;
    }
    this.host.hidden = false;
    const name = bosses[g.scenarioId].name;
    if (this.name !== name) this.prepare(name);
    this.host.style.opacity = String(state.opacity);
    const written = (low || this.reduced.matches ? 1 : state.ink) * this.total;
    for (const { path, start, length } of this.paths) {
      const remaining = clamp(start + length - written, 0, length);
      const offset = String(remaining);
      if (path.style.strokeDashoffset !== offset) path.style.strokeDashoffset = offset;
      path.style.visibility = remaining >= length ? "hidden" : "visible";
    }
    return true;
  }
}
