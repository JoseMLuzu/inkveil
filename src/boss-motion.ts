import puppet from "./assets/puppeteer.json";
import manifest from "./assets/boss-movement.json";
import { clearOfStacks, type Obstacles, type ScenarioId } from "./archive-layout";
import { AI, clamp } from "./config";
import type { Enemy } from "./types";

function motion(id: string, name: string, size: number, soles: number[]) {
  const clip = manifest.clips.find(item => item.id === id);
  if (!clip || soles.length !== clip.frameCount) throw new Error("Invalid boss clip: " + id);
  return { name, size, clip, soles };
}

export const [descent, idle, stride, collapse] = puppet;
export function entranceDuration(id: ScenarioId) {
  return id === "teatro_marionetas" ? descent.duracionSegundos : AI.bossDrawing;
}

// Bottom of the planted foot in each original cell, measured from the top.
export const bosses = {
  archivo_olvidado: motion("Encuadernador", "El Encuadernador", 4.95, [493, 493, 489, 492, 493, 488]),
  jardin_de_tinta: motion("Flor_Marchita", "La Flor Marchita", 4.8, [494, 494, 494, 497, 497, 498]),
  teatro_marionetas: {
    name: "El Titiritero", size: 7.65,
    clip: { frameCount: stride.frames, frameDurationMs: stride.segundosPorFrame * 1000,
      durationMs: stride.duracionSegundos * 1000, atlas: "Titiritero/" + stride.archivo },
    soles: Array(stride.frames).fill(stride.ancla[1]) as number[],
  },
} satisfies Record<ScenarioId, { name: string; size: number; clip: { frameCount: number; frameDurationMs: number; durationMs: number; atlas: string }; soles: number[] }>;

export type InkSource = Pick<Enemy, "id" | "kind" | "x" | "z" | "walk" | "facing">;
export type GroundView = { x: number; z: number; halfWidth: number; halfDepth: number };

export function advanceBossWalk(e: Enemy, dt: number) {
  const travel = Math.hypot(e.x - (e.previousX ?? e.x), e.z - (e.previousZ ?? e.z));
  if (e.speed > 0 && travel > 1e-6) e.walk += Math.min(dt * 1.45, travel / e.speed);
}

export function bossFrame(id: ScenarioId, seconds: number) {
  const { clip } = bosses[id];
  return Math.floor((seconds * 1000 + 1e-6) / clip.frameDurationMs) % clip.frameCount;
}

export function bossAnchor(id: ScenarioId, frame: number) {
  return bosses[id].soles[frame] / (id === "teatro_marionetas" ? stride.celda[1] : manifest.frameHeight);
}

// Favor lateral entrances so the drawing stays clear of the timer and the player.
export function sketchSite(p: { x: number; z: number }, radius: number, obstacles: Obstacles) {
  const side = p.x > 0 ? -1 : 1;
  for (const dz of [1.8, -1.8, 4, -4, 6, -6]) {
    for (const sign of [side, -side]) {
      const x = p.x + sign * Math.sqrt(53 - dz * dz), z = p.z + dz;
      if (Math.abs(x) < 21 && Math.abs(z) < 21 && clearOfStacks(x, z, radius, obstacles)) return { x, z };
    }
  }
}

export function bossStride(id: ScenarioId, distance: number, timer: number, pattern: number) {
  const { pace, radius, lateral } = AI.bossStride[id];
  const flower = id === "jardin_de_tinta";
  const forward = clamp((distance - radius) * .6, -1, 1);
  const side = lateral * (pattern % 2 ? -1 : 1) * (flower ? 1 : .8 + .35 * Math.sin(timer * 4));
  // Plant the feet before firing, then push off into the next arc.
  const brake = clamp((timer - .24) / .86, 0, 1);
  const release = timer > AI.bossCooldown ? 1 : clamp((AI.bossCooldown - timer) / .16, 0, 1);
  const surge = Math.exp(-(((timer - 3.38) / .28) ** 2));
  return { forward, side, pace: pace * brake * release * (1 + surge * (flower ? .65 : 1.2)) };
}
