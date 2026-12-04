import { archiveCanvas, archiveRandom, archiveTexture } from "./archive-paper";

const tau = Math.PI * 2;

export function ribbonTexture() {
  const ctx = archiveCanvas(256, 96);
  const random = archiveRandom(40021);
  ctx.translate(0, 48);
  ctx.beginPath();
  ctx.moveTo(1, 2);
  ctx.bezierCurveTo(44, -15, 115, -33, 206, -28);
  ctx.quadraticCurveTo(250, -28, 254, -5);
  ctx.bezierCurveTo(238, 22, 158, 32, 91, 19);
  ctx.quadraticCurveTo(52, 12, 1, 2);
  const body = ctx.createLinearGradient(0, -32, 0, 29);
  body.addColorStop(0, "#4f2945");
  body.addColorStop(.3, "#231324");
  body.addColorStop(.7, "#211520");
  body.addColorStop(1, "#663343");
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineCap = "round";
  for (let i = 0; i < 34; i++) {
    const y = (random() - .5) * 55;
    ctx.strokeStyle = i % 5 === 0 ? "#fff1ce" : i % 2 ? "#ba7c72" : "#301b30";
    ctx.globalAlpha = .3 + random() * .65;
    ctx.lineWidth = .6 + random() * 3.3;
    ctx.beginPath();
    ctx.moveTo(random() * 80, y * .35 + 2);
    ctx.bezierCurveTo(93, y * .75 - 6, 168, y - 4, 223 + random() * 29, y * .7);
    ctx.stroke();
  }
  return archiveTexture(ctx);
}

export function nibTexture(ivory: boolean) {
  const ctx = archiveCanvas(192, 88);
  ctx.translate(0, 44);
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.quadraticCurveTo(56, -13, 112, -13);
  ctx.lineTo(145, -36);
  ctx.quadraticCurveTo(153, -25, 186, 0);
  ctx.quadraticCurveTo(157, 21, 145, 35);
  ctx.lineTo(112, 13);
  ctx.quadraticCurveTo(57, 13, 2, 0);
  const edge = ctx.createLinearGradient(0, -34, 0, 33);
  edge.addColorStop(0, ivory ? "#ffe0a2" : "#d79d7a");
  edge.addColorStop(.36, ivory ? "#fff6d8" : "#1a101b");
  edge.addColorStop(.69, ivory ? "#f0bb80" : "#2e1935");
  edge.addColorStop(1, ivory ? "#af655a" : "#c28276");
  ctx.fillStyle = edge;
  ctx.fill();
  ctx.lineWidth = ivory ? 3.2 : 2.4;
  ctx.strokeStyle = ivory ? "#552c38" : "#fbe3ae";
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(39, 1);
  ctx.quadraticCurveTo(114, -5, 184, 0);
  ctx.strokeStyle = ivory ? "#fffdf2" : "#f4b780";
  ctx.lineWidth = 2.3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(151, 0, 3.1, 0, tau);
  ctx.fillStyle = ivory ? "#6e3542" : "#eeb985";
  ctx.fill();
  return archiveTexture(ctx);
}

export function sentenceSigilTexture() {
  const ctx = archiveCanvas(256, 256);
  const random = archiveRandom(6023);
  ctx.translate(128, 128);
  ctx.lineCap = "round";
  for (let i = 0; i < 32; i++) {
    const angle = random() * tau;
    ctx.strokeStyle = i % 7 === 0 ? "#ffdf9a" : i % 3 ? "#2a1729" : "#723742";
    ctx.lineWidth = 1 + random() * 6;
    ctx.beginPath();
    ctx.arc(0, 0, 92 + random() * 13, angle, angle + .28 + random() * 1.4);
    ctx.stroke();
  }
  ctx.strokeStyle = "#f4ce8e";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, 92, 0, tau);
  ctx.stroke();
  ctx.strokeStyle = "#693746";
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, 0, 65, 0, tau);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    ctx.save();
    ctx.rotate(i * tau / 8);
    ctx.beginPath();
    ctx.moveTo(110, 0);
    ctx.lineTo(82, -6);
    ctx.lineTo(74, 0);
    ctx.lineTo(82, 6);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? "#f9d892" : "#391c2f";
    ctx.fill();
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = "#f5ce86";
    ctx.stroke();
    ctx.restore();
  }
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = "#341a2d";
  ctx.lineWidth = 7;
  ctx.strokeRect(-26, -26, 52, 52);
  ctx.strokeStyle = "#f7d495";
  ctx.lineWidth = 2;
  ctx.strokeRect(-26, -26, 52, 52);
  return archiveTexture(ctx);
}

export function inkDropTexture() {
  const ctx = archiveCanvas(48, 48);
  ctx.beginPath();
  ctx.moveTo(2, 25);
  ctx.bezierCurveTo(11, 21, 24, 9, 34, 12);
  ctx.bezierCurveTo(51, 16, 49, 38, 32, 38);
  ctx.bezierCurveTo(21, 37, 12, 27, 2, 25);
  ctx.fillStyle = "#2d142b";
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(34, 19, 8, 3.5, .35, 0, tau);
  ctx.fillStyle = "#f2cf94";
  ctx.fill();
  return archiveTexture(ctx);
}

export function blotTexture() {
  const ctx = archiveCanvas(192, 192);
  const random = archiveRandom(12917);
  ctx.translate(96, 96);
  for (let i = 0; i < 38; i++) {
    const angle = i * 2.39996;
    const radius = 28 + random() * 36;
    const length = 12 + random() * 26;
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = i % 6 === 0 ? "#9b565c91" : i % 3 ? "#29152bc2" : "#46203caa";
    ctx.beginPath();
    ctx.moveTo(12, -4);
    ctx.quadraticCurveTo(radius * .65, -length * .42, radius + length, (random() - .5) * 12);
    ctx.quadraticCurveTo(radius, length * .22, 20, 8);
    ctx.fill();
    if (i % 2 === 0) {
      ctx.beginPath();
      ctx.ellipse(radius + 17, length * .23, 2 + random() * 6, 2 + random() * 2.5, 0, 0, tau);
      ctx.fill();
    }
    ctx.restore();
  }
  const center = ctx.createRadialGradient(0, 0, 2, 0, 0, 65);
  center.addColorStop(0, "#2916294d");
  center.addColorStop(.59, "#2916298f");
  center.addColorStop(1, "#29162900");
  ctx.fillStyle = center;
  ctx.fillRect(-65, -65, 130, 130);
  return archiveTexture(ctx);
}

export function wetPoolTexture(vortex = false) {
  const ctx = archiveCanvas(192, 192);
  const random = archiveRandom(vortex ? 7105 : 4713);
  ctx.translate(96, 96);
  if (vortex) {
    ctx.lineCap = "round";
    for (let arm = 0; arm < 3; arm++) {
      for (let layer = 0; layer < 3; layer++) {
        ctx.strokeStyle = ["#201126df", "#5b325f", "#ebc6e5"][layer];
        ctx.lineWidth = [21, 11, 2.6][layer];
        ctx.beginPath();
        for (let i = 0; i <= 50; i++) {
          const p = i / 50;
          const angle = (arm / 3 + p * .72) * tau;
          const r = 8 + 70 * p + layer * 2;
          const x = Math.cos(angle) * r;
          const y = Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
  } else {
    const liquid = ctx.createRadialGradient(-22, -20, 2, 5, 7, 84);
    liquid.addColorStop(0, "#533247");
    liquid.addColorStop(.28, "#251325");
    liquid.addColorStop(.73, "#21151e");
    liquid.addColorStop(.9, "#4f293a");
    liquid.addColorStop(1, "#7f3d46a3");
    const edges = Array.from({ length: 30 }, (_, i) => {
      const angle = i * tau / 30;
      const radius = 65 + Math.cos(i * 2) * 7 + random() * 15;
      return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius * .79 };
    });
    const first = edges[0];
    const last = edges[edges.length - 1];
    ctx.beginPath();
    ctx.moveTo((last.x + first.x) / 2, (last.y + first.y) / 2);
    for (const [i, edge] of edges.entries()) {
      const next = edges[(i + 1) % edges.length];
      ctx.quadraticCurveTo(edge.x, edge.y, (edge.x + next.x) / 2, (edge.y + next.y) / 2);
    }
    ctx.closePath();
    ctx.fillStyle = liquid;
    ctx.fill();
    ctx.strokeStyle = "#913f596b";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.lineCap = "round";
    ctx.rotate(-.24);
    for (let i = 0; i < 7; i++) {
      const y = -31 + i * 9;
      const x = -48 + random() * 32;
      ctx.strokeStyle = i % 3 === 0 ? "#f2cada9c" : "#ad7d9c55";
      ctx.lineWidth = .8 + random() * 2.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 16, y - 4, x + 24 + random() * 18, y + 1);
      ctx.stroke();
    }
  }
  return archiveTexture(ctx);
}
