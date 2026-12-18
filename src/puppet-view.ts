import { paintTarget, paintInkLine, paintInkArc, warningInk, warningIvory } from "./attack-marks";
import hand from "/assets/enemies/bosses/Titiritero/mano_madera.png?url";
import mask from "/assets/enemies/bosses/Titiritero/mascara_papel.png?url";
import facade from "/assets/enemies/bosses/Titiritero/fachada_carton.png?url";
import { C } from "./config";
import { stageBounds } from "./archive-layout";
import { preloadImage } from "./image-preload";
import { between, facadeX, stageRules as r, sweepPoint, unit, type PuppetCast } from "./puppet-combat";
import type { Point } from "./player-abilities";

let art: { hand: HTMLImageElement; mask: HTMLImageElement; facade: HTMLImageElement } | undefined;
export async function preparePuppet() {
  if (art) return;
  const [arm, face, wall] = await Promise.all([hand, mask, facade].map(preloadImage));
  art = { hand: arm, mask: face, facade: wall };
}

const black = warningInk,
  ivory = warningIvory;
const tau = Math.PI * 2;

// All ground marks share the combat coordinates. Lift only affects the prop artwork.
export function paintPuppet(ctx: CanvasRenderingContext2D, c: PuppetCast, low: boolean) {
  const half = ctx.canvas.width / 2,
    scale = half / C.arena;
  ctx.clearRect(0, 0, half * 2, half * 2);
  ctx.save();
  ctx.setTransform(scale, 0, 0, scale, half, half - stageBounds.centerZ * scale);
  ctx.lineCap = "round";
  const t = c.age,
    times = c.clip.impactosSegundos,
    hit = times[0],
    age = t - hit;
  function stamp(
    key: keyof NonNullable<typeof art>,
    p: Point,
    width: number,
    angle: number,
    alpha = 1,
    squash = 1,
  ) {
    if (!art || alpha <= 0) return;
    const img = art[key];
    const h = (width * img.height) / img.width;
    ctx.save();
    ctx.translate(p.x, p.z);
    ctx.scale(1, 1.27);
    ctx.rotate(angle);
    ctx.globalAlpha = unit(alpha);
    ctx.drawImage(img, -width / 2, (-h * squash) / 2, width, h * squash);
    ctx.restore();
  }
  function stroke(color: string, width: number) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function line(a: Point, b: Point) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.z);
    ctx.lineTo(b.x, b.z);
  }
  function cord(p: Point) {
    line({ x: p.x - 0.3, z: stageBounds.centerZ - C.arena }, p);
    stroke(black, 0.09);
    stroke("#e7ae75", 0.028);
  }
  function splash(p: Point, a: number, size: number) {
    if (a < 0 || a > 1.2) return;
    ctx.save();
    ctx.translate(p.x, p.z);
    ctx.globalAlpha = unit((1.2 - a) * 1.5);
    ctx.fillStyle = black;
    const s = size * (0.35 + 0.65 * unit(a * 6));
    ctx.beginPath();
    for (let j = 0; j < 28; j++) {
      const angle = (j * tau) / 28;
      const width = s * (1 + 0.22 * Math.cos(j * 4.7 + p.x) + 0.16 * Math.sin(j * 9 + p.z));
      ctx.lineTo(Math.cos(angle) * width, Math.sin(angle) * width * 0.68);
    }
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-s * 0.26, -s * 0.31, s * 0.33, s * 0.08, -0.21, 0, tau);
    ctx.fillStyle = "#f5d2a899";
    ctx.fill();
    ctx.fillStyle = black;
    for (let i = 0; i < (low ? 5 : 19); i++) {
      const angle = i * 2.4,
        length = s * (1.1 + (i % 5) * 0.32) * unit(a * 4);
      ctx.beginPath();
      ctx.ellipse(
        Math.cos(angle) * length,
        Math.sin(angle) * length,
        s * (0.13 + (i % 4) * 0.08),
        s * 0.075,
        angle,
        0,
        tau,
      );
      ctx.fill();
    }
    ctx.restore();
  }
  if (c.clip.id === "mano" || c.clip.id === "barrido") {
    const progress = unit(age / r.sweep[c.phase]);
    const a = c.angle - r.span[c.phase] / 2;
    const arc = (radius: number, end: number) => {
      ctx.beginPath();
      ctx.arc(c.origin.x, c.origin.z, radius, a, a + r.span[c.phase] * end);
    };
    if (age < 0) {
      paintInkArc(ctx,c.origin,c.radius,a,r.span[c.phase],r.thickness[c.phase],t/hit);
    } else {
      ctx.globalAlpha = unit((1.42 - age) * 1.3);
      for (const offset of c.phase ? [-0.64, 0, 0.64] : [0]) {
        arc(c.radius + offset, progress);
        stroke(black, c.phase ? 0.53 : 2.5);
        const width = c.phase ? 0.27 : 1.25;
        for (let j = 0; j < (low ? 6 : 22); j++) {
          const edge = (j % 2 ? 1 : -1) * width;
          const start = (j * 0.381) % 1;
          if (start > progress) continue;
          ctx.beginPath();
          ctx.arc(
            c.origin.x,
            c.origin.z,
            c.radius + offset + edge * (0.95 + 0.21 * Math.sin(3 * j)),
            a + start * r.span[c.phase],
            a + Math.min(progress, start + 0.16) * r.span[c.phase],
          );
          stroke(j % 3 ? black : "#cfa088", j % 3 ? 0.105 : 0.058);
        }
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 6; i++) splash(sweepPoint(c, i / 5), age - (i * r.sweep[c.phase]) / 5, 0.55);
    }
    const angle = a + progress * r.span[c.phase];
    const q = sweepPoint(c, progress);
    const arm = between(c.origin, q, 0.53);
    arm.z -= age < 0 ? (c.phase ? 0.7 : 3) * unit(-age * 3) : 0;
    if (!c.phase && age < 0 && t>.08) cord(arm);
    stamp("hand", arm, c.radius * 1.15, angle, unit(t * 5) * unit((0.76 - age) * 2.4));
  } else if (c.clip.id === "decorado") {
    c.lanes.forEach((z, i) => {
      const elapsed = t - times[i],
        x = facadeX(i, elapsed);
      ctx.lineCap = "butt";
      if (elapsed < 0) {
        const side = i ? -1 : 1;
        paintInkLine(ctx,{x:-22*side,z},{x:22*side,z},r.laneWidth/2,t/times[i],false);
      } else {
        const direction = i ? -1 : 1;
        const tail = facadeX(i, elapsed - 0.64);
        line({ x: tail, z }, { x, z });
        ctx.globalAlpha = unit((r.crossing + 0.25 - elapsed) * 3);
        stroke(black, 1.08);
        stroke("#864848", 0.12);
        for (let j = 0; j < 19; j++) {
          const at = ((j + 2) * r.crossing) / 22;
          splash(
            { x: facadeX(i, at), z: z + 0.24 * Math.sin(j * 5) * direction },
            elapsed - at,
            0.86 + 0.28 * Math.cos(j * 4),
          );
        }
        ctx.globalAlpha = 1;
        if (elapsed < r.crossing) {
          ctx.fillStyle = "#211c26aa";
          ctx.fillRect(x - r.facadeWidth / 2, z - r.laneWidth / 2, r.facadeWidth, r.laneWidth);
          ctx.strokeStyle = ivory;
          ctx.lineWidth = 0.09;
          ctx.strokeRect(x - r.facadeWidth / 2, z - r.laneWidth / 2, r.facadeWidth, r.laneWidth);
          cord({ x, z: z - 1.24 });
          stamp("facade", { x, z: z - 1 }, r.facadeWidth, low ? 0 : 0.036 * Math.sin(t * 18));
        }
      }
    });
  } else if (c.clip.id === "mascaras") {
    c.masks.forEach((q, i) => {
      const elapsed = t - times[i],
        start = 0.2 + i * 0.25;
      if (t < start) return;
      if (elapsed < 0) {
        const f = unit((t - start) / (times[i] - start));
        paintTarget(ctx, q, r.maskRadius, f);
        const sway = low ? 0 : Math.sin(t * 8 + i) * 0.46 * (1 - f);
        const face = { x: q.x + sway, z: q.z - 1.1 - 6 * (1 - f ** 4) };
        cord(face);
        stamp("mask", face, 2.1, sway * 0.4);
      } else {
        splash(q, elapsed, r.maskRadius * 0.83);
        stamp("mask", q, 2, -0.23 + i * 0.27, unit((1.13 - elapsed) * 1.5), 0.38);
      }
    });
  } else if (c.clip.id === "zancada") {
    if (t < times[2]) {
      line(c.origin, c.steps[2]);
      stroke(black, 0.25);
      stroke(ivory, 0.1);
    }
    c.steps.forEach((q, i) => {
      if (t < times[i]) paintTarget(ctx, q, r.stepRadius, t / times[i]);
      else splash(q, t - times[i], r.stepRadius * 0.88);
    });
    const f = t - times[2];
    if (f > -0.32) stamp("hand", c.steps[2], 4.5, c.angle, unit((0.66 - f) * 2), 0.7 + unit(-f * 4));
  } else {
    const f = unit((t - r.launch) / (hit - r.launch));
    const p = between(c.origin, c.end, f);
    if (t < r.launch) {
      paintInkLine(ctx,c.origin,c.end,r.rollingRadius,t/r.launch);
    }
    for (let i = 0; i < 24 * f; i++)
      splash(between(c.origin, c.end, i / 24), t - r.launch - ((hit - r.launch) * i) / 24, 0.24);
    if (age < 0) {
      paintTarget(ctx, c.end, r.shatterRadius, t / hit);
      splash(p, 0.25, 0.55);
      stamp(
        "mask",
        { x: p.x, z: p.z - 1.1 - (low ? 0 : Math.abs(Math.sin(f * tau * 2)) * 1.55) },
        1.95,
        low ? 0 : f * tau * 3,
      );
    } else {
      splash(p, age, r.shatterRadius * 0.8);
      for (let i = 0; i < 4; i++) {
        const angle = (i * tau) / 4 + 0.5;
        ctx.save();
        ctx.translate(p.x + Math.cos(angle) * age * 4, p.z + Math.sin(angle) * age * 4);
        ctx.rotate(angle + age * 6);
        ctx.beginPath();
        ctx.rect(0, 0, 1.2, 1.8);
        ctx.clip();
        stamp("mask", { x: 0, z: 0 }, 2, i * 1.57, 1 - age * 1.6);
        ctx.restore();
      }
    }
  }
  ctx.restore();
}
