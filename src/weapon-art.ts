import type { WeaponId } from "./progression";
import { isInkWeapon } from "./ink-config";
import { rangedArt } from "./ranged-ink-art";
import { preloadImage } from "./image-preload";
import katana from "/assets/weapons/katana-de-tinta-anim.png?url";
import brush from "/assets/weapons/brocha-del-autor-anim.png?url";
import seal from "/assets/weapons/sello-de-sentencia-anim.png?url";
import inkwell from "/assets/weapons/tintero-encadenado-anim.png?url";
import pistols from "/assets/weapons/pistolas-duales-anim.png?url";
import kusarigama from "/assets/weapons/kusarigama-orbit.png?url";

import evolutionKatana from "/assets/weapons/evoluciones/katana.png?url";
import evolutionBrush from "/assets/weapons/evoluciones/brush.png?url";
import evolutionSeal from "/assets/weapons/evoluciones/seal.png?url";
import evolutionInkwell from "/assets/weapons/evoluciones/inkwell.png?url";
import evolutionPistols from "/assets/weapons/evoluciones/pistols.png?url";
import evolutionKusarigama from "/assets/weapons/evoluciones/kusarigama.png?url";
export { default as evolvedSickleBlades } from "/assets/weapons/evoluciones/sickle-blades.png?url";
export { default as weaponEvolutionArt } from "./assets/weapon-evolutions.json";

export const weaponSheets = {
  katana,
  brush,
  seal,
  inkwell,
  pistols,
  kusarigama,
};

export const evolvedWeaponSheets: Record<keyof typeof weaponSheets, string> = {
  katana: evolutionKatana,
  brush: evolutionBrush,
  seal: evolutionSeal,
  inkwell: evolutionInkwell,
  pistols: evolutionPistols,
  kusarigama: evolutionKusarigama,
};

// Weapons held close to the body sit behind the Pilgrim and attack telegraphs.
export const heldWeaponOrder = -0.5;

const portraits = new Map<string, string>();

// The original firearms share visual motifs with their attack effects.
function fireIllustration(id: string) {
  const cached = portraits.get(id);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const spark = (x: number, y: number, scale: number, rotation: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#6d2f21";
    ctx.strokeStyle = "#2b211c";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-45, 7);
    ctx.bezierCurveTo(-18, -3, -12, -15, 1, -21);
    ctx.bezierCurveTo(25, -31, 33, -9, 29, 3);
    ctx.bezierCurveTo(23, 22, -11, 15, -45, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#cf7040";
    ctx.beginPath();
    ctx.moveTo(-24, 7);
    ctx.quadraticCurveTo(-7, 0, 7, -13);
    ctx.quadraticCurveTo(30, -23, 22, 3);
    ctx.quadraticCurveTo(14, 17, -24, 7);
    ctx.fill();
    ctx.fillStyle = "#ffe5ad";
    ctx.beginPath();
    ctx.ellipse(12, -2, 10, 6, -0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  if (id === "orbit") {
    ctx.translate(96, 96);
    ctx.rotate(-0.4);
    ctx.strokeStyle = "#6a4935";
    ctx.lineWidth = 2.7;
    ctx.beginPath();
    ctx.ellipse(0, 0, 63, 36, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = i * ((2 * Math.PI) / 3);
      spark(63 * Math.cos(a), 36 * Math.sin(a), 0.48, a + Math.PI / 2);
    }
  } else if (id === "cone") {
    for (let i = -1; i <= 1; i++)
      spark(110, 95 + i * 34, i ? 0.94 : 1.23, -0.22 + i * 0.56);
  } else {
    spark(99, 95, 1.55, -0.5);
    spark(65, 139, 0.44, -0.5);
  }
  const url = canvas.toDataURL("image/png");
  portraits.set(id, url);
  return url;
}

export function weaponArtwork(id: WeaponId, level = 1) {
  const index = Math.max(0, Math.min(4, level - 1));
  if (id !== "bow" && id !== "disc" && isInkWeapon(id)) {
    const column = index % 3;
    const row = Math.floor(index / 3);
    return `<span class="weapon-portrait atlas-frame" style="--weapon-column:${column};--weapon-row:${row}" aria-hidden="true"><img src="${evolvedWeaponSheets[id]}" alt="" decoding="async" draggable="false"></span>`;
  }
  const url =
    id === "bow" || id === "disc"
      ? rangedArt[id][index].url
      : fireIllustration(id);
  return `<span class="weapon-portrait" aria-hidden="true"><img src="${url}" alt="" decoding="async" draggable="false"></span>`;
}

export function preloadUpgradeArtwork() {
  return Promise.allSettled([
    ...Object.values(evolvedWeaponSheets),
    rangedArt.bow[0].url,
    rangedArt.disc[0].url,
    ...["spark", "orbit", "cone"].map(fireIllustration),
  ].map(preloadImage));
}
