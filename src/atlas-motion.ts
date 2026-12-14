import map from "./assets/el-cartografo.json";
import borrado from "./assets/el-borrado.json";
import cronista from "./assets/la-cronista.json";
import type { CharacterId } from "./character-config";
import { clamp } from "./config";
import { facingForMotion, type Facing } from "./peregrino-animation";

const atlasDirection = { down: "front", up: "back", left: "left", right: "right" } as const;
export type AtlasCharacterId = Exclude<CharacterId, "peregrino">;
export type AtlasClip = keyof typeof borrado.clips;
function mapClip(direction: Facing, walking: boolean) {
  const [width, height] = map.cell;
  const [x, y] = map.directions[direction].pivotPx;
  const frames = (walking ? map.order : [0]).map(i => ({
    sourceRect: { x: i % map.columns * width, y: Math.floor(i / map.columns) * height, width, height },
    anchor: { x: x / width, y: y / height }, durationMs: map.frameMs,
  }));
  return { frames, durationMs: frames.length * map.frameMs };
}

const cartographer = {
  sourceCell: map.cell[0], atlasCell: map.cell[0],
  clips: {
    walk_front: mapClip("down", true), walk_back: mapClip("up", true),
    walk_left: mapClip("left", true), walk_right: mapClip("right", true),
    idle_front: mapClip("down", false), idle_back: mapClip("up", false),
    idle_left: mapClip("left", false), idle_right: mapClip("right", false),
  },
};
export const atlasManifests = { el_cartografo: cartographer, el_borrado: borrado, la_cronista: cronista };

export function atlasRatio(id: AtlasCharacterId) {
  const { sourceCell, atlasCell } = atlasManifests[id];
  return atlasCell / sourceCell;
}

// Match the Pilgrim's visible footprint, excluding transparent atlas margins.
// Keep direction-specific foot pivots and gameplay collision radii independent.
export const atlasProportions = {
  el_borrado: { width: 1.44, height: 1.01 },
  // Match height but preserve the narrower hood and quill.
  la_cronista: { width: 1.14, height: .96 },
  el_cartografo: { width: 1.54, height: .98 },
} satisfies Record<AtlasCharacterId, { width: number; height: number }>;

export const characterPreviewSize = { width: 360, height: 290, cell: 232 };
const bounds = { left: 132, right: 228, top: 224, bottom: 268 };
const speed = 145;

export class AtlasAnimation {
  constructor(private readonly id: AtlasCharacterId) {}

  private facing: Facing = "down";
  private moving = false;
  private elapsedMs = 0;

  get flip() { return this.id === "el_cartografo" && this.facing === "left" && map.directions.left.flipX; }
  get scale() { return this.id === "el_cartografo" ? map.directions[this.facing].scale : 1; }

  aimAtRest(angle: number) {
    if (!this.moving) this.facing = facingForMotion(Math.cos(angle), Math.sin(angle), this.facing);
  }

  get clip(): AtlasClip {
    return `${this.moving ? "walk" : "idle"}_${atlasDirection[this.facing]}`;
  }

  frame(reduced = false) {
    const { frames } = atlasManifests[this.id].clips[this.clip];
    let remaining = reduced ? 0 : this.elapsedMs;
    for (const frame of frames) {
      if (remaining < frame.durationMs) return frame;
      remaining -= frame.durationMs;
    }
    return frames[0];
  }

  advance(dt: number, dx: number, dy: number) {
    const moving = Math.hypot(dx, dy) > 1e-5;
    if (moving) this.facing = facingForMotion(dx, dy, this.facing);
    if (this.moving !== moving) this.elapsedMs = 0;
    this.moving = moving;
    this.elapsedMs = (this.elapsedMs + dt * 1000) % atlasManifests[this.id].clips[this.clip].durationMs;
  }
}

export class PreviewPosition {
  x = characterPreviewSize.width / 2;
  y = 239;

  step(delta: number, horizontal: number, vertical: number) {
    const dt = clamp(delta, 0, 0.05);
    const length = Math.max(1, Math.hypot(horizontal, vertical));
    const x = clamp(this.x + horizontal * speed * dt / length, bounds.left, bounds.right);
    const y = clamp(this.y + vertical * speed * dt / length, bounds.top, bounds.bottom);
    const change = { dt, dx: x - this.x, dy: y - this.y };
    this.x = x;
    this.y = y;
    return change;
  }
}

export class PreviewMotion extends AtlasAnimation {
  private readonly position = new PreviewPosition();
  get x() { return this.position.x; }
  get y() { return this.position.y; }

  step(delta: number, horizontal: number, vertical: number) {
    const { dt, dx, dy } = this.position.step(delta, horizontal, vertical);
    this.advance(dt, dx, dy);
  }
}
