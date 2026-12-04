import { clamp } from "./config";

export interface InkTransitionOptions {
  duration?: number;
  prepare?: () => Promise<void>;
}

// Adaptación del controlador Canvas del paquete INKVEIL al bucle del juego.
export class InkTransition {
  busy = false;
  private readonly canvas = document.createElement("canvas");
  private readonly ctx = this.canvas.getContext("2d");
  private phase?: { duration: number; elapsed: number; reveal: boolean; finish?: () => void };

  constructor(private readonly root: HTMLElement) {
    this.canvas.className = "ink-transition";
    this.canvas.setAttribute("aria-hidden", "true");
    this.canvas.hidden = true;
    document.body.append(this.canvas);
  }

  async run(change: () => void, { duration = 400, prepare }: InkTransitionOptions = {}) {
    if (this.busy) return false;
    this.busy = true;
    this.root.inert = true;
    try {
      if (prepare) await prepare();
      if (!this.ctx || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        change();
        return true;
      }
      this.canvas.hidden = false;
      await this.animate(duration / 2, false);
      change();
      await this.animate(duration / 2, true);
      return true;
    } finally {
      this.phase = undefined;
      this.canvas.hidden = true;
      this.root.inert = false;
      this.busy = false;
    }
  }

  private animate(duration: number, reveal: boolean) {
    return new Promise<void>((finish) => {
      this.phase = { duration: duration / 1000, elapsed: 0, reveal, finish };
      this.update(0);
    });
  }

  update(dt: number) {
    const p = this.phase;
    if (!p || !this.ctx) return;
    p.elapsed += dt;
    const progress = p.duration > 0 ? clamp(p.elapsed / p.duration, 0, 1) : 1;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = innerWidth;
    const h = innerHeight;
    const width = Math.round(w * dpr);
    const height = Math.round(h * dpr);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.paint(this.ctx, w, h, progress, p.reveal);
    if (progress === 1 && p.finish) {
      const finish = p.finish;
      p.finish = undefined;
      finish();
    }
  }

  private paint(ctx: CanvasRenderingContext2D, w: number, h: number, p: number, reveal: boolean) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#141215";
    if ((!reveal && p === 1) || (reveal && p === 0)) {
      ctx.fillRect(0, 0, w, h);
      return;
    }
    if (p === 0 || p === 1) return;
    const edge = -100 + p * p * (3 - 2 * p) * (w + 200);
    const anchor = reveal ? w : 0;
    ctx.beginPath();
    ctx.moveTo(anchor, 0);
    for (let y = 0; y < h; y += 8) {
      ctx.lineTo(edge + Math.sin(y * .051) * 14 + Math.sin(y * .137) * 8 + Math.sin(y * .009) * 22, y);
    }
    ctx.lineTo(edge, h);
    ctx.lineTo(anchor, h);
    ctx.fill();
    for (let i = 0; i < 60; i++) {
      ctx.globalAlpha = .4 + (i % 5) * .12;
      ctx.fillRect(edge + Math.sin(i * 4.9) * 32, (i * 79.31) % h, 10 + i % 14, 1 + i % 3);
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.ellipse(edge + 45 + Math.sin(i * 2.1) * 24, (i * 117.7) % h, 2 + i % 4, 3 + i % 5, 0, 0, 2 * Math.PI);
      ctx.fill();
    }
    this.brush(ctx, edge, h * (.5 + Math.sin(p * 2 * Math.PI) * .16), Math.min(w, h) / 600);
  }

  private brush(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(.65);
    ctx.scale(scale, scale);
    ctx.shadowColor = "#0008";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "#493128";
    ctx.strokeStyle = "#95704c";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-12, -270);
    ctx.quadraticCurveTo(0, -300, 12, -270);
    ctx.lineTo(18, -65);
    ctx.lineTo(-18, -65);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#a98759";
    ctx.fillRect(-20, -80, 40, 22);
    ctx.fillStyle = "#decca7";
    ctx.beginPath();
    ctx.moveTo(-20, -58);
    ctx.bezierCurveTo(-35, -15, -18, 15, 0, 45);
    ctx.bezierCurveTo(20, 16, 34, -15, 20, -58);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#141215";
    ctx.beginPath();
    ctx.moveTo(-22, -6);
    ctx.quadraticCurveTo(-15, 30, 0, 45);
    ctx.quadraticCurveTo(25, 13, 24, -12);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#655142";
    ctx.lineWidth = 1;
    for (let i = -13; i <= 13; i += 5) {
      ctx.beginPath();
      ctx.moveTo(i, -55);
      ctx.quadraticCurveTo(i * 1.2, -8, 0, 37);
      ctx.stroke();
    }
    ctx.restore();
  }

  dispose() {
    this.canvas.remove();
  }
}
