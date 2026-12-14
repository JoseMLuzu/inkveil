import blot from "/assets/enemies/garden/0.png?url";
import runner from "/assets/enemies/garden/1.png?url";
import graft from "/assets/enemies/garden/2.png?url";
import vine from "/assets/enemies/garden/3.png?url";
import bud from "/assets/enemies/garden/4.png?url";
import scarecrow from "/assets/enemies/garden/5.png?url";
import slash from "/assets/enemies/garden/fx/0.png?url";
import furrow from "/assets/enemies/garden/fx/1.png?url";
import stamens from "/assets/enemies/garden/fx/2.png?url";
import trail from "/assets/enemies/garden/fx/3.png?url";
import hatch from "/assets/enemies/garden/fx/4.png?url";
import jump from "/assets/enemies/garden/fx/5.png?url";
import thorn from "/assets/enemies/garden/fx/espina.png?url";
import petal from "/assets/enemies/garden/fx/petalo.png?url";
import { garden } from "./garden-config";
export { thorn, petal };
export const gardenArt = [blot, runner, graft, vine, bud, scarecrow];
const effects = [slash, furrow, stamens, trail, hatch, jump];
// Sole rows measured in 320px cells, excluding trailing leaves.
const soles = [
  [290, 290, 288, 289, 293, 292, 287, 290],
  [250, 235, 211, 248, 229, 230, 192, 236],
  [294, 291, 290, 292, 284, 284, 284, 284],
  [300, 296, 299, 295, 292, 294, 292, 294],
  [292, 293, 293, 293, 290, 290, 290, 287],
  [289, 289, 282, 279, 286, 287, 288, 286],
];
export function gardenSole(id: number, pose: number) {
  return soles[id][pose] / 320;
}
export function gardenPose(id: number, walk: number, age?: number, dormant = false) {
  const spec = garden[id];
  if (age === undefined) return dormant ? 4 : Math.floor((walk * 1000) / spec.msMovimiento) % 4;
  const active = age - spec.aviso;
  if (id === 5) return active < 0 ? (age < 0.43 ? 5 : 6) : active < spec.activo ? 7 : 4;
  if (id === 4 && age < 2.7) return Math.floor(age * 4) % 4;
  return active < 0 ? (age < spec.aviso * 0.53 ? 4 : 5) : active < spec.activo ? 6 : 7;
}

// The fixed-coordinate FX sheets are only for the archive demonstration.
export function gardenPreview(id: number) {
  return `<div class="garden-preview" data-garden-preview="${id}"><span><img alt="" src="${gardenArt[id]}"></span><img alt="" src="${effects[id]}"></div>`;
}
export function animateGardenPreview(root: HTMLElement, low: boolean) {
  const el = root.querySelector<HTMLElement>("[data-garden-preview]");
  if (!el) return;
  const id = Number(el.dataset.gardenPreview),
    s = garden[id];
  const body = el.querySelector("span")!,
    fx = el.lastElementChild as HTMLElement;
  const w = [112, 149, 127, 137, 151, 147][id];
  body.style.width = w / 3.6 + "%";
  const rows = Math.ceil(s.celdas / 6);
  fx.style.height = rows * 100 + "%";
  const poses: Keyframe[] = [],
    moves: Keyframe[] = [],
    frames: Keyframe[] = [];
  for (let i = 0; i < s.celdas; i++) {
    const t = i / 10,
      f = Math.max(0, Math.min(1, (t - s.aviso) / s.activo));
    const k = gardenPose(id, t, t);
    const x = (id === 4 ? 165 : 88) + f * [30, 198, 0, 172, 0, 160][id];
    const y = 163 - (id === 5 ? 44 * Math.sin(f * Math.PI) : 0);
    poses.push({ transform: `translate(${-25 * (k % 4)}%,${k < 4 ? 0 : -50}%)` });
    moves.push({ left: (x - w / 2) / 3.6 + "%", top: (y - w * 0.92) / 2.1 + "%" });
    frames.push({ transform: `translate(${(-100 * (i % 6)) / 6}%,${(-100 * Math.floor(i / 6)) / rows}%)` });
  }
  const options = { duration: s.celdas * 100, iterations: Infinity, easing: `steps(${s.celdas},end)` };
  for (const [target, keys] of [
    [body, moves],
    [body.firstElementChild!, poses],
    [fx, frames],
  ] as const) {
    const animation = target.animate([...keys, keys.at(-1)!], options);
    if (low) {
      animation.pause();
      animation.currentTime = 0;
    }
  }
}
