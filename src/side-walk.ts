import data from "./assets/marcha.json";
import { characters, type CharacterId } from "./character-config";
import { C } from "./config";

const index = { peregrino: 0, el_borrado: 1, la_cronista: 2, el_cartografo: 3 };
const cell = data.celda;

// All four profile sheets have ~478 visible pixels per 512 px cell.
// Preserve their drawn aspect ratio and match the front walk's visible height.
export const sideSize = 2.75;
export const sidePreviewScale = .94;
export const sideClips = data.clips.map(clip => clip.pivotes.map(([x, y], i) => ({
  sourceRect: { x: i % data.columnas * cell, y: Math.floor(i / data.columnas) * cell, width: cell, height: cell },
  anchor: { x: x / cell, y: y / cell },
  durationMs: clip.duracionMs,
})));

export class SideWalk {
  private phase = 0;
  private readonly frames;
  private readonly speed;

  constructor(id: CharacterId) {
    this.frames = sideClips[index[id]];
    this.speed = C.speed * characters[id].movement;
  }

  reset() { this.phase = 0; }

  advance(dt: number, distance: number, speed = this.speed) {
    if (dt <= 0) return;
    // A dash can travel several strides in a single tick. Cap only the visual cadence.
    const seconds = Math.min(distance / speed, dt * 1.4);
    this.phase = (this.phase + seconds * 1000 / this.frames[0].durationMs) % this.frames.length;
  }

  get index() { return Math.floor(this.phase + 1e-8) % this.frames.length; }
  get frame() { return this.frames[this.index]; }
}
