import { relicAnimations, relicColumns, relicFrameRate } from "./relic-animation";
import { relicClipUrls } from "./relic-activation-art";
import { relics, inkwellHealing } from "./relics";
import { relicArt } from "./relic-art";
import hero from "/assets/relics/demo/heroe.png?url";
import blot from "/assets/relics/demo/borron.png?url";
import runner from "/assets/relics/demo/tachon.png?url";
import errata from "/assets/relics/demo/errata.png?url";

const actors = [
  { url: hero, x: 151, y: 196, size: 95 },
  { url: blot, x: 280, y: 147, size: 62 },
  { url: runner, x: 331, y: 196, size: 65 },
  { url: errata, x: 248, y: 224, size: 61 },
];

export function relicPreview(id: number, level: number) {
  const rows = Math.ceil(relicAnimations[id].frames / relicColumns);
  return `<div class="relic-preview" data-relic-preview="${id}">
    <img class="relic-preview-icon" alt="" src="${relicArt[relics[id].icono]}">
    <div class="relic-demo">
    ${id === 0 ? `<i class="healing-drop"></i><strong class="healing-value">+${inkwellHealing} ♥ · ${relics[id].valores[level]} %</strong>` : ""}
    ${(id === 0 ? actors.slice(0,2) : actors).map(({ url, x, y, size }) => `<img class="relic-preview-actor" alt="" src="${url}" style="left:${100 * (x - size / 2) / 440}%;top:${100 * (y - size * .93) / 282}%;width:${100 * size / 440}%;height:${100 * size / 282}%">`).join("")}
    <span class="relic-clip" aria-hidden="true" style="background-image:url('${relicClipUrls[id]}');background-size:${relicColumns * 100}% ${rows * 100}%"></span>
    </div>
  </div>`;
}

export function animateRelicPreview(root: HTMLElement, reduced: boolean) {
  const host = root.querySelector<HTMLElement>("[data-relic-preview]");
  if (!host) return;
  const clip = relicAnimations[Number(host.dataset.relicPreview)];
  const layer = host.querySelector<HTMLElement>(".relic-clip")!;
  const rows = Math.ceil(clip.frames / relicColumns);
  const position = (frame: number) => ({
    backgroundPosition: `${100 * (frame % relicColumns) / (relicColumns - 1)}% ${100 * Math.floor(frame / relicColumns) / Math.max(1, rows - 1)}%`,
  });
  if (reduced) {
    layer.style.backgroundPosition = position(Math.floor(clip.frames * .5)).backgroundPosition;
    return;
  }
  if (host.dataset.relicPreview === "0") {
    const timing = { duration: 2200, iterations: Infinity };
    host.querySelectorAll(".relic-preview-actor")[1].animate([
      {opacity:1}, {opacity:1,offset:.18}, {opacity:0,transform:"scale(.2) translateY(80%)",offset:.32}, {opacity:0}
    ], timing);
    host.querySelector(".healing-drop")!.animate([
      {opacity:0}, {opacity:1,offset:.29}, {left:"49%",top:"24%", opacity:1,offset:.45},
      {left:"34%",top:"53%",opacity:1,offset:.63}, {opacity:0,offset:.64}, {opacity:0}
    ],timing);
    host.querySelector(".healing-value")!.animate([{opacity:0},{opacity:0,offset:.58},{opacity:1,offset:.67},{opacity:1,offset:.9},{opacity:0}],timing);
    return;
  }
  const rest = 10;
  const frames = clip.frames + rest;
  const keys = Array.from({ length: frames }, (_, index) => ({
    ...position(Math.min(index, clip.frames - 1)),
    opacity: index < clip.frames ? 1 : 0,
    offset: index / frames,
    easing: "step-end",
  }));
  layer.animate([...keys, { ...position(clip.frames - 1), opacity: 0, offset: 1 }], {
    duration: 1000 * frames / relicFrameRate,
    iterations: Infinity,
  });
}
