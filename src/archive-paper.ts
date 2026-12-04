import * as T from "three";

export function archiveRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function archiveCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d")!;
}

export function archiveTexture(ctx: CanvasRenderingContext2D) {
  const tex = new T.CanvasTexture(ctx.canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const size = 1280;

export function crossedInk() {
  const ctx = archiveCanvas(size, size);
  const random = archiveRandom(68232);
  ctx.lineCap = "round";
  for (let i = 0; i < 32; i++) {
    const x = 75 + random() * (size - 150);
    const y = 75 + random() * (size - 150);
    const length = 26 + random() * 95;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((random() - 0.6) * 0.7);
    for (let line = 0; line < 3; line++) {
      ctx.strokeStyle = line === 1 ? "#3d2d37a5" : "#59434f69";
      ctx.lineWidth = 1 + random() * 3.8;
      ctx.beginPath();
      ctx.moveTo(random() * 14, line * 4);
      ctx.quadraticCurveTo(length * 0.5, -7 + line * 4, length, line * 3 + 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  return archiveTexture(ctx);
}

export function bossStroke() {
  const ctx = archiveCanvas(1024, 192);
  const random = archiveRandom(17344);
  ctx.lineCap = "round";
  for (let i = 0; i < 145; i++) {
    const y = 96 + (random() - 0.5) * 135;
    const start = random() ** 3 * 170;
    const end = 1024 - random() ** 3 * 260;
    ctx.lineWidth = 0.7 + random() ** 2 * 12;
    ctx.strokeStyle =
      i % 9 === 0 ? "#ac74618c" : i % 5 === 0 ? "#342434b5" : "#241d25bb";
    ctx.beginPath();
    ctx.moveTo(start, y + 20);
    ctx.bezierCurveTo(247, y - 38, 680, y + 16, end, y - 14);
    ctx.stroke();
  }
  for (let i = 0; i < 92; i++) {
    ctx.fillStyle = i % 5 ? "#281f29a2" : "#955d51";
    ctx.beginPath();
    ctx.arc(
      20 + random() * 982,
      12 + random() * 167,
      0.8 + random() ** 3 * 6,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  return archiveTexture(ctx);
}
