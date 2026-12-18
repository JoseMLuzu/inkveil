import { attackClips } from "./enemy-clips";
import { enemyAttackArt } from "./enemy-view";
import { inkWeapons, INK_FRAMES, INK_VFX_FPS, type InkWeaponId } from "./ink-config";
import { rangedImpactTuning } from "./ranged-ink-impact";
import slash from "/assets/vfx/katana-corte.png?url";
import stroke from "/assets/vfx/brocha-brochazo.png?url";
import stamp from "/assets/vfx/sello-impresion.png?url";
import splash from "/assets/vfx/tintero-salpicadura.png?url";
import bullets from "/assets/vfx/pistolas-yin-yang.png?url";
import sickle from "/assets/vfx/kusarigama-cut.png?url";
import arrow from "/assets/vfx/arrow-hit.png?url";
import disc from "/assets/vfx/disc-hit.png?url";

const effects = { katana: slash, brush: stroke, seal: stamp, inkwell: splash, pistols: bullets, kusarigama: sickle, bow: arrow, disc };
const labels: Record<string,string> = {
  cuts:"Cortes", halfAngle:"Semiarco (rad)", cooldown:"Pausa (s)", volleys:"Salvas", bounces:"Rebotes",
  widthScale:"Ancho ×", duration:"Duración (s)", slow:"Freno", dot:"Daño periódico", spread:"Propagación",
  splashes:"Salpicaduras", radius:"Radio", stamps:"Sellos", angularSpeed:"Giro", blades:"Hojas",
  chainDamage:"Daño de cadena", period:"Ciclo (s)", shots:"Flechas", pierce:"Perforación", width:"Ancho",
  count:"Discos", hold:"Espera (s)", waypoints:"Desvíos",
};
export function changes(id: InkWeaponId, index: number) {
  const levels = inkWeapons[id].levels;
  const prior: Record<string,unknown> | undefined = levels[index-1];
  if (!prior) return "";
  return Object.entries(levels[index]).flatMap(([key, value]) => {
    const old = prior[key];
    if (!labels[key] || value === old || typeof old !== "number") return [];
    const format = (n: number) => key === "slow" ? Math.round(n*100)+"%" : n.toLocaleString("es");
    return [labels[key]+" "+format(old)+" → "+format(Number(value))];
  }).join(" · ");
}

export function demoButton(label: string) {
  return `<button type="button" class="demo-button" data-replay>↻ ${label}</button>`;
}

// Both attack libraries use six cells in row-major order, with different exposure times.
export function playAttack(root: HTMLElement, weapon: InkWeaponId, kind: number) {
  const stage = root.querySelector<HTMLElement>(".book-weapon-preview, .book-enemy-art");
  if (!stage) return;
  const player = stage.classList.contains("book-weapon-preview");
  const url = player ? effects[weapon] : enemyAttackArt(kind);
  const durations: number[] | undefined = player
    ? Array(INK_FRAMES).fill(weapon === "bow" || weapon === "disc" ? rangedImpactTuning.frameTime : 1 / INK_VFX_FPS)
    : attackClips[kind]?.frames;
  if (!durations || !url) return;
  stage.querySelector(".demo-sheet")?.remove();
  const layer = document.createElement("span");
  layer.className = "demo-sheet";
  const img = new Image();
  img.alt = "";
  layer.append(img);
  stage.append(layer);
  img.onload = () => {
    if (!stage.isConnected || !img.isConnected) return;
    const total = durations.reduce((a,b) => a+b,0);
    let time = 0;
    const frames = durations.map((duration,i) => {
      const offset = time / total;
      time += duration;
      return { transform: `translate(${-(i%3)*100/3}%,${-Math.floor(i/3)*50}%)`, easing:"step-end", offset };
    });
    const motion = img.animate([...frames, {...frames[5],offset:1}], {duration:total*1000, iterations:2});
    motion.onfinish = () => layer.remove();
  };
  img.onerror = () => layer.remove();
  img.src = url;
}
