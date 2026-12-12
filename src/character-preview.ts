import { PreviewMotion, atlasRatio, characterPreviewSize, type AtlasClip, type AtlasCharacterId } from "./atlas-motion";
import { prepareCharacterAtlases } from "./character-atlases";

const movementKeys = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyW", "KeyA", "KeyS", "KeyD"]);

export function mountCharacterPreview(stage: HTMLElement, id: AtlasCharacterId) {
  const canvas = stage.querySelector("canvas")!;
  const start = stage.querySelector<HTMLButtonElement>("[data-preview-start]");
  const portrait = start ?? stage.querySelector("img")!;
  let animated = !start;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  let textures: Map<AtlasClip, HTMLImageElement> | undefined;
  void prepareCharacterAtlases(id).then((images) => { textures = images; }).catch(() => {});
  const ratio = atlasRatio(id);
  const motion = new PreviewMotion(id);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const keys = new Set<string>();
  const { width, height, cell } = characterPreviewSize;
  const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  shadow.addColorStop(0, "#26182a95");
  shadow.addColorStop(1, "#26182a00");
  let lastFrame: ReturnType<PreviewMotion["frame"]> | undefined;
  let lastX = 0;
  let lastY = 0;

  canvas.addEventListener("pointerdown", () => canvas.focus());
  canvas.addEventListener("blur", () => keys.clear());
  canvas.addEventListener("keydown", (event) => {
    if (!movementKeys.has(event.code) || event.altKey || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    event.stopPropagation();
    keys.add(event.code);
  });
  canvas.addEventListener("keyup", (event) => keys.delete(event.code));

  const update = (dt: number) => {
    if (!animated || !canvas.isConnected || !textures?.has("idle_front")) return;
    const horizontal = Number(keys.has("ArrowRight") || keys.has("KeyD")) -
      Number(keys.has("ArrowLeft") || keys.has("KeyA"));
    const vertical = Number(keys.has("ArrowDown") || keys.has("KeyS")) -
      Number(keys.has("ArrowUp") || keys.has("KeyW"));
    motion.step(dt, horizontal, vertical);
    const image = textures.get(motion.clip);
    if (!image) return;
    const frame = motion.frame(reduced.matches);
    const { x, y } = motion;
    if (frame === lastFrame && x === lastX && y === lastY) return;
    lastFrame = frame;
    lastX = x;
    lastY = y;
    const source = frame.sourceRect;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(31, 7);
    ctx.fillStyle = shadow;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
    ctx.drawImage(image, source.x * ratio, source.y * ratio,
      source.width * ratio, source.height * ratio,
      x - frame.anchor.x * cell, y - frame.anchor.y * cell, cell, cell);
    const focus = !!start && canvas.hidden && document.activeElement === start;
    canvas.hidden = false;
    portrait.hidden = true;
    if (focus) canvas.focus({ preventScroll: true });
  };
  start?.addEventListener("click", () => {
    animated = true;
    update(0);
  });
  return { update, clearInput: () => keys.clear() };
}
