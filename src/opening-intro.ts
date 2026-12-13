import * as T from "three";
import quillUrl from "/assets/intro/pluma.png?url";
import dropUrl from "/assets/intro/gota-sheet.png?url";
import { preloadImage } from "./image-preload";
import { introArt, introPose, IntroTimeline } from "./intro-timeline";

export class OpeningIntro {
  private readonly dialog = document.createElement("section");
  private readonly canvas = document.createElement("canvas");
  private readonly skip = document.createElement("button");
  private readonly point = new T.Vector3();
  private readonly ctx = this.canvas.getContext("2d");
  private assets?: [HTMLImageElement, HTMLImageElement];
  private failed = false;
  private clock?: IntroTimeline;
  private finish?: () => void;
  private started = false;

  constructor(
    private readonly hud: HTMLElement,
    private readonly impact: () => void,
  ) {
    this.dialog.className = "intro-stage";
    this.dialog.setAttribute("role", "dialog");
    this.dialog.setAttribute("aria-modal", "true");
    this.dialog.setAttribute("aria-label", "Prólogo de Última Luz");
    this.canvas.setAttribute("aria-hidden", "true");
    this.skip.className = "intro-skip";
    this.skip.type = "button";
    this.skip.textContent = "Saltar intro";
    this.skip.addEventListener("click", () => this.end());
    this.dialog.append(this.canvas, this.skip);
    Promise.all([preloadImage(quillUrl), preloadImage(dropUrl)]).then(
      (images) => {
        this.assets = images;
      },
      () => {
        this.failed = true;
      },
    );
  }

  start(finish: () => void, controlsEnabled = true) {
    if (
      this.started ||
      this.failed ||
      !this.ctx ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      finish();
      return;
    }
    this.started = true;
    this.finish = finish;
    this.clock = new IntroTimeline();
    this.hud.hidden = true;
    document.body.append(this.dialog);
    this.enableControls(controlsEnabled);
  }

  enableControls(enabled: boolean) {
    this.dialog.inert = !enabled;
    if (enabled && this.active) this.skip.focus({ preventScroll: true });
  }

  get active() {
    return this.clock !== undefined;
  }

  get reveal() {
    return this.clock ? introPose(this.clock.elapsed).reveal : undefined;
  }

  update(elapsed: number) {
    if (!this.clock) return;
    if (this.failed) {
      this.end();
      return;
    }
    if (!this.assets) return;
    if (this.clock.advance(elapsed)) this.impact();
    if (this.clock.done) this.end();
  }

  end() {
    if (!this.clock) return;
    this.clock = undefined;
    this.dialog.remove();
    this.hud.hidden = false;
    const finish = this.finish;
    this.finish = undefined;
    finish?.();
  }

  draw(camera: T.Camera, origin: { x: number; z: number }) {
    const ctx = this.ctx;
    if (!this.clock || !this.assets || !ctx) return;
    const [quill, atlas] = this.assets;
    const pixelRatio = Math.min(devicePixelRatio, 1.5);
    const w = innerWidth;
    const h = innerHeight;
    const width = Math.round(w * pixelRatio);
    const height = Math.round(h * pixelRatio);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    this.point.set(origin.x, 0.045, origin.z).project(camera);
    const x = ((1 + this.point.x) * w) / 2;
    const y = ((1 - this.point.y) * h) / 2;
    const unit = Math.min(w / 785, h / 680);
    const {
      tipX,
      tipY,
      rotation,
      quill: showQuill,
      drop,
    } = introPose(this.clock.elapsed);
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if (drop) {
      const frame = introArt.dropFrames[drop.frame];
      const [u, v] = frame.sourceRect;
      const [left, top, right, bottom] = frame.trimBox;
      const sourceWidth = right - left;
      const sourceHeight = bottom - top;
      const drawWidth = drop.width * unit;
      const drawHeight = (drawWidth * sourceHeight) / sourceWidth;
      const baseline = y + drop.y * unit;
      ctx.globalAlpha = drop.opacity;
      ctx.drawImage(
        atlas,
        u + left,
        v + top,
        sourceWidth,
        sourceHeight,
        x + drop.x * unit - drawWidth / 2,
        drop.top ? baseline : baseline - drawHeight,
        drawWidth,
        drawHeight,
      );
      ctx.globalAlpha = 1;
    }
    if (showQuill) {
      const scale = unit * 0.195;
      const [pivotX, pivotY] = introArt.quill.nibPivot;
      const [imageWidth, imageHeight] = introArt.quill.size;
      ctx.save();
      ctx.translate(x + tipX * unit, y + tipY * unit);
      ctx.rotate(rotation);
      ctx.drawImage(
        quill,
        -pivotX * scale,
        -pivotY * scale,
        imageWidth * scale,
        imageHeight * scale,
      );
      ctx.restore();
    }
  }
}
