import { archiveCanvas, archiveTexture } from "./archive-paper";

const tau = Math.PI * 2;

export function inkPickupTexture() {
  const ctx = archiveCanvas(96, 96);
  const liquid = ctx.createRadialGradient(35, 42, 1, 49, 54, 42);
  liquid.addColorStop(0, "#916694");
  liquid.addColorStop(.46, "#4e3159");
  liquid.addColorStop(.79, "#241629");
  liquid.addColorStop(1, "#120e17");
  const rim = ctx.createLinearGradient(0, 0, 40, 90);
  rim.addColorStop(0, "#fff0b8");
  rim.addColorStop(.48, "#efad48");
  rim.addColorStop(1, "#984e22");
  for (const [radius, fill] of [[47, "#34191a"], [42, rim], [35, "#6a301e"], [32, "#ffcd70"]] as const) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(48, 48, radius, 0, tau);
    ctx.fill();
  }
  ctx.translate(16, 16);
  ctx.scale(.66, .66);
  ctx.beginPath();
  ctx.moveTo(54, 6);
  ctx.bezierCurveTo(50, 30, 76, 37, 78, 59);
  ctx.bezierCurveTo(81, 78, 66, 89, 47, 88);
  ctx.bezierCurveTo(29, 88, 16, 76, 18, 59);
  ctx.bezierCurveTo(20, 40, 40, 29, 54, 6);
  ctx.closePath();
  ctx.fillStyle = liquid;
  ctx.fill();
  ctx.strokeStyle = "#211627";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(42, 37);
  ctx.quadraticCurveTo(26, 49, 29, 62);
  ctx.strokeStyle = "#fff1dc";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(61, 75);
  ctx.quadraticCurveTo(70, 69, 69, 61);
  ctx.strokeStyle = "#d9a0ce";
  ctx.lineWidth = 3;
  ctx.stroke();
  return archiveTexture(ctx);
}

export function experienceInkTexture() {
  const ctx = archiveCanvas(144, 144);
  ctx.translate(72, 72);

  ctx.fillStyle = "#352533";
  ctx.beginPath();
  ctx.moveTo(-35, -49);
  ctx.bezierCurveTo(-59, -40, -64, -14, -55, 10);
  ctx.bezierCurveTo(-60, -14, -51, -34, -35, -49);
  ctx.closePath();
  ctx.moveTo(41, 46);
  ctx.bezierCurveTo(59, 34, 66, 12, 56, -9);
  ctx.bezierCurveTo(60, 12, 52, 33, 41, 46);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(-63, -6, 2.5, 4, -.3, 0, tau);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(60, 32, 2, 3.5, .5, 0, tau);
  ctx.fill();

  ctx.lineCap = "round";
  ctx.strokeStyle = "#ead1ba";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-54, -25);
  ctx.quadraticCurveTo(-51, -33, -46, -38);
  ctx.moveTo(58, 12);
  ctx.quadraticCurveTo(57, 20, 54, 26);
  ctx.stroke();
  return archiveTexture(ctx);
}
