import brushUrl from "/assets/menu/ink-transition/brush.png?url";
import textureUrl from "/assets/menu/ink-transition/texture.jpg?url";
import { clamp } from "./config";
import { preloadImage } from "./image-preload";

export interface InkTransitionOptions {
  duration?: number;
  prepare?: () => Promise<void>;
}

type Phase = "cover" | "hold" | "reveal";
const timing = { cover: 520, hold: 80, reveal: 300 };
const fullDuration = timing.cover + timing.hold + timing.reveal;
const brushAnchor = { x: 0.5, y: 0.885 };
const ease = (p: number) => p * p * (3 - 2 * p);

export class InkTransition {
  busy = false;
  private readonly canvas = document.createElement("canvas");
  private readonly ctx = this.canvas.getContext("2d");
  private readonly artwork = Promise.all([
    preloadImage(brushUrl), preloadImage(textureUrl),
  ]).catch(() => undefined);
  private images?: [HTMLImageElement, HTMLImageElement];
  private phase?: { kind: Phase; duration: number; elapsed: number; finish?: () => void };

  constructor(private readonly root: HTMLElement) {
    this.canvas.className = "ink-transition";
    this.canvas.setAttribute("aria-hidden", "true");
    this.canvas.hidden = true;
    document.body.append(this.canvas);
  }

  async run(change: () => void, { duration = 450, prepare }: InkTransitionOptions = {}) {
    if (this.busy) return false;
    this.busy = true;
    const wasInert = this.root.inert;
    this.root.inert = true;
    try {
      if (prepare) await prepare();
      if (!this.ctx || duration <= 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        change();
        return true;
      }
      this.images = await this.artwork;
      this.canvas.hidden = false;
      await this.animate("cover", duration);
      change();
      await this.animate("hold", duration);
      await this.animate("reveal", duration);
      return true;
    } finally {
      this.phase = undefined;
      this.canvas.hidden = true;
      this.root.inert = wasInert;
      this.busy = false;
    }
  }

  private animate(kind: Phase, duration: number) {
    return new Promise<void>((finish) => {
      this.phase = { kind, duration: duration * timing[kind] / fullDuration / 1000, elapsed: 0, finish };
      this.update(0);
    });
  }

  update(dt: number) {
    const phase = this.phase;
    if (!phase || !this.ctx) return;
    phase.elapsed += dt;
    const progress = clamp(phase.elapsed / phase.duration, 0, 1);
    const dpr = Math.min(devicePixelRatio || 1, 1.25);
    const w = innerWidth;
    const h = innerHeight;
    const width = Math.round(w * dpr);
    const height = Math.round(h * dpr);
    const resized = this.canvas.width !== width || this.canvas.height !== height;
    if (resized) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    if (phase.kind !== "hold" || resized || dt === 0) {
      this.ctx.setTransform(width / w, 0, 0, height / h, 0, 0);
      this.paint(this.ctx, w, h, progress, phase.kind);
    }
    if (progress === 1 && phase.finish) {
      const finish = phase.finish;
      phase.finish = undefined;
      finish();
    }
  }

  private paint(ctx: CanvasRenderingContext2D, w: number, h: number, p: number, phase: Phase) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#141215";
    if (phase === "cover" && p === 0) return;
    if (phase === "reveal" && p === 1) return;

    if (phase === "hold" || (phase === "cover" && p === 1) || (phase === "reveal" && p === 0)) {
      ctx.fillRect(0, 0, w, h);
      this.textureInk(ctx, w, h);
      return;
    }
    if (phase === "reveal") {
      const edge = -h * .35 + ease(p) * (w + h * .7);
      ctx.beginPath();
      ctx.moveTo(w, 0);
      for (let y = 0; y <= h + 10; y += 10) {
        ctx.lineTo(edge + (y / h - .5) * h * .3 + Math.sin(y * .091) * 9 + Math.sin(y * .027) * 15, y);
      }
      ctx.lineTo(w, h + 10);
      ctx.closePath();
      ctx.fill();
      this.textureInk(ctx, w, h);
      return;
    }

    const sweep = p * 3;
    const row = Math.floor(sweep);
    const local = sweep - row;
    for (let i = 0; i < row; i++) this.stroke(ctx, w, h, i, 1);
    const { x, y, direction } = this.stroke(ctx, w, h, row, local);
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.ellipse(x + direction * (24 + i * 9), y + Math.sin(i * 3.7) * h * .14 + local * 14, 2 + i % 3, 3 + i % 4, .3, 0, 2 * Math.PI);
      ctx.fill();
    }
    this.textureInk(ctx, w, h);
    const brush = this.images?.[0];
    if (!brush) return;
    const height = h * 1.6;
    const width = height * brush.naturalWidth / brush.naturalHeight;
    const pressure = Math.sin(local * Math.PI);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(direction * .58 + pressure * .05);
    ctx.scale(1 + pressure * .1, 1);
    ctx.drawImage(brush, -width * brushAnchor.x, -height * brushAnchor.y, width, height);
    ctx.restore();
  }

  private stroke(ctx: CanvasRenderingContext2D, w: number, h: number, row: number, p: number) {
    const direction = row % 2 === 0 ? 1 : -1;
    const y = h * (.13 + row * .37);
    const pad = h * .42;
    const start = direction === 1 ? -pad : w + pad;
    const x = start + direction * (w + 2 * pad) * ease(p);
    const lo = Math.min(start, x);
    const hi = Math.max(start, x);
    const radius = h * .255;
    ctx.beginPath();
    ctx.moveTo(lo, y - radius);
    for (let u = lo; u < hi; u += 8) {
      ctx.lineTo(u, y - radius + Math.sin(u * .041 + row) * 5 + Math.sin(u * .121) * 2);
    }
    ctx.lineTo(hi, y - radius);
    ctx.lineTo(hi, y + radius);
    for (let u = hi; u > lo; u -= 8) {
      ctx.lineTo(u, y + radius + Math.sin(u * .067 + row) * 6);
    }
    ctx.lineTo(lo, y + radius);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(18, h * .035), radius * .99, 0, 0, 2 * Math.PI);
    ctx.fill();
    return { x, y, direction };
  }

  private textureInk(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const texture = this.images?.[1];
    if (!texture) return;
    ctx.globalCompositeOperation = "source-in";
    ctx.drawImage(texture, 0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  }

  dispose() {
    this.canvas.remove();
  }
}
