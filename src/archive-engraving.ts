import { archiveCanvas, archiveRandom, archiveTexture } from "./archive-paper";
import { archivePageDepth, archivePageWidth } from "./archive-layout";
import { archiveSketches, archiveSites } from "./archive-stage";

type Pen = CanvasRenderingContext2D;
const tau = 2 * Math.PI;
const umber = "#462e28", wine = "#762c27";

function ring(ctx: Pen, r: number, weight: number, start = 0, end = tau) {
  ctx.beginPath();
  ctx.arc(0, 0, r, start, end);
  ctx.lineWidth = weight;
  ctx.stroke();
}

function path(ctx: Pen, data: string, weight = .033, fill = false) {
  const p = new Path2D(data);
  ctx.lineWidth = weight;
  if (fill) ctx.fill(p);
  ctx.stroke(p);
}

function compass(ctx: Pen) {
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = umber;
  ctx.globalAlpha = .55;
  for (const r of [1.24, 1.38, 3.12, 3.23, 3.8, 3.87]) ring(ctx, r, .034);
  for (let i = 0; i < 120; i++) {
    ctx.rotate(tau / 120);
    ctx.fillRect(-.014, -3.77, .028, i % 5 === 0 ? .29 : .11);
  }
  for (let i = 0; i < 16; i++) {
    const r = i % 2 ? 2.27 : i % 4 ? 3.51 : 4.52;
    ctx.strokeStyle = ctx.fillStyle = i % 4 ? umber : wine;
    path(ctx, `M0 -1.39 L-.31 -1.9 L0 -${r} L.31 -1.9 Z`, .035);
    path(ctx, `M0 -1.39 L-.31 -1.9 L0 -${r} Z`, .016, true);
    if (i % 2 === 0) {
      path(ctx, "M-.34 -2.26 Q-1 -2.55 -.85 -3 Q-.73 -2.69 -.34 -2.26 M.34 -2.26 Q1 -2.55 .85 -3 Q.73 -2.69 .34 -2.26");
      path(ctx, "M-.36 -2.17 Q-1.25 -2.42 -1.18 -2.92 M.36 -2.17 Q1.25 -2.42 1.18 -2.92");
      if (i % 4 === 0) {
        path(ctx, "M0 -4.65 l-.1 -.16 .1 -.16 .1 .16 Z", .02, true);
        ring(ctx, 4.1, .026, -1.87, -1.27);
      }
    }
    ctx.rotate(tau / 16);
  }
  ctx.fillStyle = ctx.strokeStyle = wine;
  path(ctx, "M0 -.91 C.15 -.38 1 .29 .26 .7 Q0 .83 -.26 .7 C-1 .29 -.15 -.38 0 -.91Z", .05);
  path(ctx, "M-.24 -.22 Q-.56 .36 -.12 .55 Q-.36 .36 -.24 -.22", .026, true);
  ctx.restore();
}

function seal(ctx: Pen, x: number, z: number, size: number) {
  ctx.save();
  ctx.translate(x, z);
  ctx.scale(size, size);
  ctx.strokeStyle = ctx.fillStyle = wine;
  ctx.globalAlpha = .62;
  ring(ctx, 1, .065, .43, 6.1);
  ring(ctx, .86, .03);
  for (let i = 0; i < 6; i++) {
    path(ctx, "M0 -.12 Q-.34 -.36 0 -.75 Q.34 -.36 0 -.12 M0 -.18 V-.54", .045);
    ctx.rotate(tau / 6);
  }
  ctx.restore();
}

// Pressed flowers echo the branch painted on the title desk.
function sprig(ctx: Pen, x: number, z: number, tilt: number) {
  ctx.save();
  ctx.translate(x, z);
  ctx.rotate(tilt);
  ctx.strokeStyle = ctx.fillStyle = umber;
  ctx.globalAlpha = .74;
  path(ctx, "M-2 .57 Q-1.3 -.05 -.48 .06 L.26 -.13 L1.02 -.54 L1.88 -.65 L1.06 -.46 L.32 -.06 L-.41 .14 Q-1.3 .04 -2 .57", .016, true);
  path(ctx, "M-.91 .11 Q-.73 -.47 -.22 -.8 M.06 -.08 L.68 .21 L1.15 .22 L1.7 -.04 M.97 -.5 Q.99 -.88 1.3 -1.17 M-.65 -.42 L-1.21 -.63");
  for (const [u,v,r] of [[-.23,-.8,.18],[-1.21,-.63,.12],[1.29,-1.15,.12],[1.08,-.48,.24],[1.7,-.04,.21],[.74,.19,.11],[1.86,-.65,.09],[-.69,-.38,.1]]) {
    ctx.save();
    ctx.translate(u,v);
    ctx.scale(r,r);
    ctx.fillStyle = wine;
    ctx.strokeStyle = "#552627";
    for (let i = 0; i < 5; i++) {
      ctx.rotate(tau / 5);
      path(ctx, "M0 0 C-1 -.61 -.46 -1.28 0 -1.07 C.62 -1.34 .82 -.46 0 0", .08, true);
    }
    ctx.fillStyle = "#e7b679";
    ctx.fillRect(-.15,-.15,.3,.3);
    ctx.restore();
  }
  ctx.fillStyle = wine;
  for (let i = 0; i < 11; i++) {
    ctx.beginPath();
    ctx.ellipse(Math.cos(i * 8) * 2.1, .7 + Math.sin(i * 4.3) * 1.32, .105, .05, i, 0, tau);
    ctx.fill();
  }
  ctx.restore();
}

// Incomplete illustrations, as if copied from another leaf by pressure.
const door = "M-1 1.4 H1 M-.78 1.4 V-.48 A.78 .78 0 0 1 .78 -.48 V1.4 M-.64 1.4 V-.48 A.64 .64 0 0 1 .64 -.48 V1.4 M-.63 -.49 L.13 -.15 V1.8 L-.63 1.4 Z M-.9 -.49 H.9 M-.92 -.58 H.92 M-1.23 1.55 H-.46 M.26 1.55 H1.23 M-1.4 1.72 H-.24 M.38 1.72 H1.4";
const chair = "M-.82 1.3 L-.62 -.12 L-.72 -1.25 Q-.05 -1.56 .61 -1.32 L.56 -.31 L.7 .96 M-.62 -.12 L.56 -.31 L1 .08 L-.24 .35 Z M-.24 .35 L-.28 1.66 M1 .08 L1.12 1.27 M-.67 -.9 L.58 -1.01 M-.61 -.46 L.56 -.61 M-.44 -.92 V-.51 M-.14 -.95 V-.54 M.17 -.98 V-.56 M-.72 .62 L-.27 .98 L1.04 .69";

function sketch(ctx: Pen, x: number, z: number, data: string, tilt: number) {
  ctx.save();
  ctx.translate(x, z);
  ctx.rotate(tilt);
  ctx.strokeStyle = umber;
  ctx.globalAlpha = .58;
  path(ctx, data, .049);
  ctx.translate(.045, .03);
  path(ctx, data, .02);
  if (data === door) for (let i = 0; i < 9; i++) {
    ctx.translate(i === 0 ? .14 : .055, 0);
    path(ctx, "M0 -.06 l.04 1.42", .025);
  }
  ctx.restore();
}

// Bake one transparent plate in world coordinates; no per-frame text layout.
export function archiveEngraving() {
  const size = 2048;
  const ctx = archiveCanvas(size, size);
  const random = archiveRandom(76431);
  ctx.translate(size / 2, size / 2);
  ctx.scale(size / archivePageWidth, size / archivePageDepth);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  compass(ctx);
  for (const [index, site] of archiveSketches.entries())
    sketch(ctx, site.x, site.z, index === 0 ? door : chair, site.tilt);
  seal(ctx, -8.4, -5.3, 1.06);
  seal(ctx, 7.9, 6.7, 1.37);
  seal(ctx, 2.2, -13, .82);
  seal(ctx, -13.5, 12, .85);
  const notes = [
    [-12,-6,-.23], [6.5,-8,.14], [-5,7.4,.09], [11.5,5.2,-.2],
    [-17,-1,.13], [15,1,-.18], [2,14,-.24], [-8,13,.2], [-2,-12,.2],
  ];
  for (const [x,z,tilt] of notes) {
    ctx.save();
    ctx.translate(x,z);
    ctx.rotate(tilt);
    ctx.strokeStyle = ctx.fillStyle = umber;
    ctx.globalAlpha = .49;
    path(ctx, "M-3.24 -1.1 V1.13 M-3.37 -.84 V.82 M-3.53 -.63 H2.4", .022);
    for (let row = 0; row < 4; row++) {
      let pen = -2.98;
      const y = row * .45 - .42;
      const end = 1 + random() * 2.3;
      ctx.globalAlpha = .23 + random() * .24;
      ctx.beginPath();
      ctx.moveTo(pen, y);
      while (pen < end) {
        const h = .1 + random() ** 3 * .36;
        ctx.bezierCurveTo(pen + .12,y,pen + .22,y - h,pen + .16,y - h);
        ctx.quadraticCurveTo(pen - .04,y + random() * .27,pen + .24,y);
        pen += .24;
        if (random() < .22) ctx.moveTo(pen += .2, y);
      }
      ctx.lineWidth = .043;
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const site of archiveSites) {
    const heading = Math.atan2(site.z, site.x);
    ctx.save();
    ctx.rotate(heading);
    ctx.fillStyle = umber;
    for (let i = 0; i < 12; i++) {
      const x = 4.7 + i * .82, y = Math.sin(i * .6) * .64 + (i % 2 ? .14 : -.14);
      ctx.globalAlpha = .25 + random() * .31;
      ctx.beginPath();
      ctx.ellipse(x, y, .17, .091, Math.cos(i * .6) * .38, 0, tau);
      ctx.ellipse(x - .27, y, .073, .074, 0, 0, tau);
      ctx.fill();
    }
    ctx.restore();
  }
  for (let i = 0; i < 37; i++) {
    const x = random() * 38 - 19, z = random() * 32 - 16;
    if (Math.hypot(x,z) < 4) continue;
    ctx.fillStyle = i % 4 ? umber : wine;
    for (let j = 0; j < 14; j++) {
      const r = .012 + random() ** 5 * .18;
      ctx.globalAlpha = .18 + random() * .48;
      ctx.beginPath();
      ctx.ellipse(x + random() ** 3 * 1.65,z + random() ** 3 * .98,r,r * .83,.4,0,tau);
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 5600; i++) {
    ctx.globalAlpha = random() * .94;
    ctx.fillRect(random() * 40 - 20, random() * 34 - 17, random() * .63, random() * .19);
  }
  ctx.globalCompositeOperation = "source-over";
  sprig(ctx, -10.9, -5.7, -.47);
  sprig(ctx, 10.1, 7.4, 2.82);
  sprig(ctx, 3.8, -14, -.11);
  sprig(ctx, -15.6, 11.8, -.82);
  return archiveTexture(ctx);
}
