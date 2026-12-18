import { paintInkLine, paintWarningDrops, warningInk, warningIvory } from "./attack-marks";
import { archiveRandom } from "./archive-paper";
import { bossRules as rules } from "./boss-config";
import { C, clamp } from "./config";

type Brush = CanvasRenderingContext2D;
const black = warningInk,
  ivory = warningIvory,
  stain = "#39333d";

function line(ctx: Brush, color: string, width: number) {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

// The same seed holds the torn edges in place while the wet highlights fade.
export function bindingSeam(ctx: Brush, length: number, age: number) {
  const random = archiveRandom(435);
  ctx.lineCap = "round";
  const wet = clamp(1 - age / 0.62, 0, 1);
  const depth = age < 0 ? 0.075 : 0.31 + 0.15 * wet;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(length, 0);
  if (age < 0) {
    paintInkLine(ctx, {x:0,z:0}, {x:length,z:0}, rules.threadRadius, 1+age);
  } else {
    ctx.globalAlpha = Math.min(1, wet * 3);
    ctx.beginPath();
    for (const side of [-1, 1]) {
      for (let i = 0; i <= 120; i++) {
        const x = (length * (side === 1 ? i : 120 - i)) / 120;
        ctx.lineTo(x, side * depth * (0.66 + 0.48 * random() + random() ** 7));
      }
    }
    ctx.closePath();
    ctx.fillStyle = black;
    ctx.fill();
    for (let i = 0; i < length * 6; i++) {
      const x = length * random(),
        y = (random() - 0.5) * 2.4;
      const r = 0.035 + 0.11 * random() ** 2;
      ctx.fillStyle = i % 6 ? black : stain;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.55, r, y, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(length, 0);
    line(ctx, stain, 0.22);
    line(ctx, ivory, 0.09 * wet);
  }
  // Crossed sutures emerge from the wound along the aim axis.
  for (let x = 0.35; x < length; x += 0.91) {
    const span = age < 0 ? 0.34 : 0.55 + 0.22 * random();
    ctx.beginPath();
    ctx.moveTo(x - 0.22, -span);
    ctx.quadraticCurveTo(x + 0.15, -0.09, x + 0.22, span);
    line(ctx, age < 0 ? stain : black, age < 0 ? 0.075 : 0.24);
    if (age < 0) continue;
    line(ctx, ivory, 0.07 * wet);
    ctx.fillStyle = ivory;
    ctx.beginPath();
    ctx.ellipse(x + 0.16, -0.28, 0.16 * wet, 0.045, -0.17, 0, 2 * Math.PI);
    ctx.fill();
  }
}

export function closingPage(ctx: Brush, width: number, age: number) {
  const random = archiveRandom(width > C.arena ? 749 : 967);
  const edge = width * (1 - clamp(1 + age / 0.36, 0, 1) ** 3);
  const wet = clamp(1 - age / 0.65, 0, 1);
  ctx.globalAlpha = Math.min(1, wet * 2.8);
  ctx.fillStyle = "#211b2942";
  ctx.fillRect(0, -C.arena, width, C.arena * 2);
  // All paper, bleed and gloss stay on the dangerous side of the margin.
  if (edge < width) {
    ctx.save();
    ctx.translate(edge, 0);
    ctx.beginPath();
    ctx.rect(0, -C.arena, width - edge, 2 * C.arena);
    ctx.clip();
    const page = ctx.createLinearGradient(0, 0, 6, 0);
    page.addColorStop(0, black);
    page.addColorStop(0.13, "#332c36ef");
    page.addColorStop(0.22, "#5d5658af");
    page.addColorStop(0.33, "#ffe5aebd");
    page.addColorStop(1, "#e6c28e77");
    ctx.fillStyle = page;
    ctx.fillRect(0, -C.arena, width, C.arena * 2);
    for (let z = -C.arena; z < C.arena; z += .65 + random() * .3) {
      const end = 4 + random() * width * .8;
      ctx.beginPath();
      for (let x = 1.7 + random() * .5; x < end; x += .3 + random() * .6) {
        const letters = 2 + Math.floor(random() * 7);
        ctx.moveTo(x, z);
        for (let i = 0; i < letters; i++) {
          const h = .12 + random() ** 3 * .4;
          ctx.bezierCurveTo(x + .1, z + .08, x + .32, z - h, x + .18, z - h);
          ctx.quadraticCurveTo(x + .04, z + .12, x + .22, z);
          x += .22;
        }
      }
      line(ctx, "#25202a78", .058);
      ctx.beginPath();
      ctx.moveTo(0, z - .39);
      const bleed = .5 + random() ** 3 * 2.55;
      ctx.bezierCurveTo(.42, z - .26, .68, z - .05, bleed, z + .2);
      ctx.quadraticCurveTo(.57, z + .12, 0, z + .65);
      ctx.fillStyle = black;
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(
        0.37,
        z,
        0.6 + random() ** 3 * 1.6,
        0.08 + random() * 0.32,
        random() * 0.38,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(1.2 + random() * 1.9, z - 0.17, 0.06 + random() * 0.1, 0.065, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0.25, z);
      ctx.quadraticCurveTo(0.44, z - 0.12, 0.48 + random() * 0.36, z - 0.13);
      line(ctx, ivory, 0.073 * wet);
    }
    ctx.restore();
  }
  ctx.beginPath();
  ctx.moveTo(0, -C.arena);
  ctx.lineTo(0, C.arena);
  line(ctx, black, 0.31);
  line(ctx, ivory, 0.18);
  line(ctx, stain, 0.08);
  if (age < 0) {
    const progress = clamp(1 + age / 1.5,0,1);
    // The ink bleeds into the dangerous page, leaving the corridor clear.
    for (let z = -C.arena; z < C.arena; z += .72)
      paintWarningDrops(ctx,.03,z,0,.87,progress,Math.floor(z/.72));
  }
}
