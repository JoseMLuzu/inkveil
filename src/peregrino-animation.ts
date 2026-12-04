import { C } from "./config";
import art from "./assets/peregrino-direcciones.json";

export type Facing = "down" | "up" | "left" | "right";

export const walk = {
  columns: art.columns,
  rows: art.rows,
  cell: art.frameSize[0],
  frames: art.frames,
  frameSeconds: art.frameDurationMs / 1000,
  anchorX: art.anchor[0],
  visibleHeight: 447,
} as const;

export const idle = {
  cell: 512,
  columns: 3,
  visibleHeight: 448,
  sole: 472,
} as const;

const sideSoles = [464, 468, 466, 464, 467, 468] as const;

export const facingArt = {
  down: {
    sheet: "front",
    flipX: art.directions.down.flipX,
    soles: [475, 475, 472, 481, 477, 464],
    idleColumn: 0,
  },
  up: {
    sheet: "back",
    flipX: art.directions.up.flipX,
    soles: [474, 475, 473, 472, 472, 472],
    idleColumn: 2,
  },
  left: {
    sheet: "side",
    flipX: art.directions.left.flipX,
    soles: sideSoles,
    idleColumn: 1,
  },
  right: {
    sheet: "side",
    flipX: art.directions.right.flipX,
    soles: sideSoles,
    idleColumn: 1,
  },
} as const;

const stride = C.speed * walk.frameSeconds;
export const walkCycle = stride * walk.frames;
export const walkStart = stride;

export function walkFrame(distance: number) {
  return Math.floor((distance + 1e-8) / stride) % walk.frames;
}

export function gaitAt(distance: number) {
  const phase = (distance / walkCycle) * Math.PI * 2;
  return {
    // Dos apoyos por ciclo. El peso cambia de lado en cada pisada.
    plant: Math.cos(phase * 2),
    sway: Math.sin(phase),
  };
}

export function facingForMotion(
  x: number,
  z: number,
  previous: Facing,
): Facing {
  const horizontal = Math.abs(x);
  const vertical = Math.abs(z);
  if (horizontal + vertical < 1e-5) return previous;
  // Conserva el eje cerca de una diagonal para evitar cambios de vista por roces con el mapa.
  const wasHorizontal = previous === "left" || previous === "right";
  const useX = wasHorizontal
    ? horizontal * 1.14 >= vertical
    : horizontal > vertical * 1.14;
  return useX ? (x < 0 ? "left" : "right") : z < 0 ? "up" : "down";
}

export function walkUV(frame: number) {
  return tileUV(frame, walk.columns, walk.rows, walk.cell);
}

export function idleUV(facing: Facing) {
  return tileUV(facingArt[facing].idleColumn, idle.columns, 1, idle.cell);
}

function tileUV(frame: number, columns: number, rows: number, cell: number) {
  const pad = 0.5 / cell;
  return {
    u: ((frame % columns) + pad) / columns,
    v: (rows - 1 - Math.floor(frame / columns) + pad) / rows,
    width: (1 - 2 * pad) / columns,
    height: (1 - 2 * pad) / rows,
  };
}
