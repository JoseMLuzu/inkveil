import borrado from "./assets/el-borrado.json";
import cronista from "./assets/la-cronista.json";
import type { CharacterId } from "./character-config";
import { clamp } from "./config";
import { facingForMotion, type Facing } from "./peregrino-animation";

const atlasDirection = { down: "front", up: "back", left: "left", right: "right" } as const;
export type AtlasCharacterId = Exclude<CharacterId, "peregrino">;
export type AtlasClip = keyof typeof borrado.clips;
export const atlasManifests = { el_borrado: borrado, la_cronista: cronista };

export function atlasRatio(id: AtlasCharacterId) {
  const { sourceCell, atlasCell } = atlasManifests[id];
  return atlasCell / sourceCell;
}

export const characterPreviewSize = { width: 360, height: 290, cell: 232 };
const bounds = { left: 108, right: 252, top: 224, bottom: 268 };
const speed = 145;

export class AtlasAnimation {
  constructor(private readonly id: AtlasCharacterId) {}

  private facing: Facing = "down";
  private moving = false;
  private elapsedMs = 0;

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
