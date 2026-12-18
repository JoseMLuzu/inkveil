import { SideWalk, sidePreviewScale } from "./side-walk";
import { previewSpeed, PreviewMotion, PreviewPosition, atlasProportions, atlasRatio, characterPreviewSize } from "./atlas-motion";
import { prepareCharacterAtlases } from "./character-atlases";
import type { CharacterId } from "./character-config";
import { preloadImage } from "./image-preload";
import { pilgrimSheets } from "./pilgrim-sheets";
import { facingArt, facingForMotion, idle, walk, type Facing } from "./peregrino-animation";

const movementKeys = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyW", "KeyA", "KeyS", "KeyD"]);
const { width, height, cell } = characterPreviewSize;

async function preparePose(id: CharacterId) {
  if (id !== "peregrino") {
    const images = await prepareCharacterAtlases(id);
    const motion = new PreviewMotion(id);
    return (dt: number, horizontal: number, vertical: number, reduced: boolean) => {
      motion.step(dt, horizontal, vertical);
      const frame = motion.frame(reduced);
      const ratio = motion.lateral ? 1 : atlasRatio(id);
      const { x, y, width, height } = frame.sourceRect;
      return { x: motion.x, y: motion.y, image: images.get(motion.clip)!, sx: x * ratio, sy: y * ratio,
        sw: width * ratio, sh: height * ratio, anchor: frame.anchor, lateral: motion.lateral, flip: motion.flip, scale: motion.scale, stretch: 1 };
    };
  }
  const images = Object.fromEntries(await Promise.all(Object.entries(pilgrimSheets)
    .map(async ([key, url]) => [key, await preloadImage(url)] as const)));
  const position = new PreviewPosition();
  const side = new SideWalk(id);
  let facing: Facing = "down";
  let elapsed = 0;
  let walking = false;
  return (delta: number, horizontal: number, vertical: number, reduced: boolean) => {
    const { dt, dx, dy } = position.step(delta, horizontal, vertical);
    facing = facingForMotion(dx, dy, facing);
    const moving = !!(dx || dy);
    elapsed = moving === walking ? elapsed + dt : 0;
    walking = moving;
    const view = facingArt[facing];
    if (moving) side.advance(dt, Math.hypot(dx, dy), previewSpeed);
    else side.reset();
    if (moving && view.sheet === "side") {
      const { sourceRect: rect, anchor } = side.frame;
      return { x: position.x, y: position.y, image: images.side, sx: rect.x, sy: rect.y,
        sw: rect.width, sh: rect.height, anchor, flip: facing === "left", lateral: true, scale: 1, stretch: 1 };
    }
    const frame = Math.floor(elapsed / walk.frameSeconds) % walk.frames;
    const size = moving ? walk.cell : idle.cell;
    return {
      x: position.x, y: position.y,
      image: images[moving ? view.sheet : "idle"],
      sx: (moving ? frame % walk.columns : view.idleColumn) * size,
      sy: moving ? Math.floor(frame / walk.columns) * size : 0,
      sw: size, sh: size, lateral: false, flip: view.flipX, scale: 1,
      anchor: { x: walk.anchorX, y: (moving ? view.soles[frame] : idle.sole) / size },
      stretch: moving || reduced ? 1 : 1 + Math.sin(elapsed * 3.4) * .014,
    };
  };
}

export function mountCharacterPreview(stage: HTMLElement, id: CharacterId) {
  const proportions = id === "peregrino" ? { width: 1.12, height: 1 } : atlasProportions[id];
  const canvas = stage.querySelector("canvas")!;
  const portrait = stage.querySelector("img")!;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  if (id === "la_cronista") ctx.imageSmoothingQuality = "high";
  let pose: Awaited<ReturnType<typeof preparePose>> | undefined;
  void preparePose(id).then((ready) => { pose = ready; }).catch(() => {
    const help = stage.parentElement?.querySelector("#preview-controls");
    if (help) help.textContent = "Vista animada no disponible";
  });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const keys = new Set<string>();
  const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shadow.addColorStop(0, "#26182a95");
  shadow.addColorStop(1, "#26182a00");
  let last = "";
  canvas.addEventListener("pointerdown", () => canvas.focus());
  canvas.addEventListener("blur", () => keys.clear());
  canvas.addEventListener("keydown", (event) => {
    if (!movementKeys.has(event.code) || event.altKey || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    event.stopPropagation();
    keys.add(event.code);
  });
  canvas.addEventListener("keyup", (event) => keys.delete(event.code));

  const update = (delta: number) => {
    if (!canvas.isConnected || !pose) return;
    const horizontal = Number(keys.has("ArrowRight") || keys.has("KeyD")) -
      Number(keys.has("ArrowLeft") || keys.has("KeyA"));
    const vertical = Number(keys.has("ArrowDown") || keys.has("KeyS")) -
      Number(keys.has("ArrowUp") || keys.has("KeyW"));
    const { x, y, image, sx, sy, sw, sh, anchor, flip, scale, stretch, lateral } = pose(delta, horizontal, vertical, reduced.matches);
    const key = [sx, sy, x, y, flip, stretch.toFixed(3)].join("/");
    if (key === last && image === lastImage) return;
    last = key;
    lastImage = image;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(58, 9);
    ctx.fillStyle = shadow;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
    ctx.save();
    ctx.translate(x, y);
    if (lateral) ctx.scale(flip ? -sidePreviewScale : sidePreviewScale, sidePreviewScale);
    else ctx.scale((flip ? -1 : 1) * proportions.width * scale, proportions.height * stretch * scale);
    ctx.drawImage(image, sx, sy, sw, sh, -anchor.x * cell, -anchor.y * cell, cell, cell);
    ctx.restore();
    canvas.hidden = false;
    portrait.hidden = true;
  };
  let lastImage: HTMLImageElement | undefined;
  return { update, clearInput: () => keys.clear() };
}
