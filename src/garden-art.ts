import gardenAtlas from "/assets/enemies/garden/atlas.png?url";
import { gardenFrames, GardenMotion } from "./garden-motion";
import slash from "/assets/enemies/garden/fx/0.png?url";
import furrow from "/assets/enemies/garden/fx/1.png?url";
import stamens from "/assets/enemies/garden/fx/2.png?url";
import trail from "/assets/enemies/garden/fx/3.png?url";
import jump from "/assets/enemies/garden/fx/5.png?url";
import thorn from "/assets/enemies/garden/fx/espina.png?url";
import petal from "/assets/enemies/garden/fx/petalo.png?url";
import { garden } from "./garden-config";
export { thorn, petal, gardenAtlas };
const effects = [slash, furrow, stamens, trail, null, jump];

function cell(id: number) {
  const { tile } = gardenFrames[id];
  return `<img src="${gardenAtlas}" alt="" style="left:${-100 * (tile % 3)}%;top:${-100 * Math.floor(tile / 3)}%">`;
}

export function gardenPortrait(id: number) {
  return `<span class="book-atlas garden-tile" aria-hidden="true">${cell(id)}</span>`;
}

export function gardenPreview(id: number) {
  const layer = `<span class="${id === 4 ? "husks" : ""}">${cell(id)}</span>`;
  const effect = id === 4 ? `<span class="seedling">${cell(0)}</span>`.repeat(3)
    : `<img alt="" src="${effects[id]}">`;
  return `<div class="garden-preview" data-garden-preview="${id}">${layer.repeat(id === 4 ? 2 : 1)}${effect}</div>`;
}

// Match the fixed 360 × 210 effect sheets while keeping the body pivot grounded.
export function animateGardenPreview(root: HTMLElement, low: boolean) {
  const el = root.querySelector<HTMLElement>("[data-garden-preview]");
  if (!el) return;
  const id = Number(el.dataset.gardenPreview);
  const s = garden[id], frame = gardenFrames[id];
  const pose = new GardenMotion();
  const width = frame.size * (id === 5 ? 44 : id === 0 ? 67 : 54);
  const duration = s.celdas * 100;
  const options = { duration, iterations: Infinity };
  el.querySelectorAll<HTMLElement>("span:not(.seedling)").forEach((body, part) => {
    body.style.width = width / 3.6 + "%";
    body.style.transformOrigin = `${frame.anchorX * 100}% ${frame.anchorY * 100}%`;
    const moves: Keyframe[] = [];
    for (let i = 0; i <= s.celdas * 2; i++) {
      const t = i / 20;
      pose.sample(id, t, t);
      const travel = Math.max(0, Math.min(1, (t - s.aviso) / s.activo));
      const x = (id === 4 ? 165 : 88) + travel * [30, 198, 0, 172, 0, 160][id];
      const y = 163 - pose.lift * 50;
      const split = pose.opening * (part ? 1 : -1);
      const angle = (pose.strike - pose.wind) * (id === 2 ? -5 : 12) + split * 48;
      const spread = 1 + pose.wind * (id === 2 ? .29 : .07) + .1 * pose.strike;
      moves.push({
        left: (x + split * 26 - width * frame.anchorX) / 3.6 + "%",
        top: (y - width * frame.anchorY) / 2.1 + "%",
        transform: `rotate(${angle}deg) scale(${spread},${1 - .15 * pose.wind - .44 * pose.opening})`,
        opacity: 1 - pose.opening * .65,
      });
    }
    const motion = body.animate(moves, options);
    if (low) { motion.pause(); motion.currentTime = 0; }
  });
  if (id === 4) {
    const hatch = s.aviso * 1000 / duration;
    el.querySelectorAll<HTMLElement>(".seedling").forEach((child, i) => {
      child.style.width = "24%";
      child.style.left = "34%";
      child.style.top = "38%";
      const emergence = child.animate([
        { opacity: 0, transform: "scale(.2)", offset: 0 },
        { opacity: 0, transform: "scale(.2)", offset: hatch },
        { opacity: 1, transform: `translate(${(i - 1)*60}%,${i === 1 ? -40 : 8}%) scale(.8)`, offset: hatch + .07 },
        { opacity: 1, transform: `translate(${(i - 1)*123}%,${i === 1 ? -70 : 35}%)` },
      ], options);
      if (low) { emergence.pause(); emergence.currentTime = 0; }
    });
    return;
  }
  const fx = el.lastElementChild as HTMLElement;
  const rows = Math.ceil(s.celdas / 6);
  fx.style.height = rows * 100 + "%";
  const frames: Keyframe[] = [];
  for (let i = 0; i < s.celdas; i++) {
    frames.push({ transform: `translate(${-100 * (i % 6) / 6}%,${-100 * Math.floor(i / 6) / rows}%)` });
  }
  const effect = fx.animate([...frames, frames.at(-1)!], { ...options, easing: `steps(${s.celdas},end)` });
  if (low) { effect.pause(); effect.currentTime = 0; }
}
