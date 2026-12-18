import * as T from "three";
import { archiveCanvas, archiveTexture } from "./archive-paper";
import { descent } from "./boss-motion";
import { PuppetRig, puppetScale } from "./puppet-rig";
import { stageRules, unit, type PuppetCombat } from "./puppet-combat";
import type { Game } from "./model";
import body from "/assets/enemies/bosses/Titiritero/el_titiritero.png?url";

const segments = 28;
const releaseDelays = [0, 0.06, 0.12, 0.085, 0.02];
const cords = releaseDelays.length;
const bands = [-3.9, -1.8, -0.6, 3.9];
const ink = [0x1d1114, 0xe3ac68, 0x541c1a, 0x150c0e];

// Each ribbon starts on a live joint and extends beyond the camera, even when
// the boss is against the bottom edge. Only the severed ends can move freely.
class Strings {
  private readonly geometry = new T.BufferGeometry();
  private readonly positions = new T.BufferAttribute(
    new Float32Array(cords * (segments + 1) * bands.length * 3),
    3,
  );
  readonly mesh = new T.Mesh(
    this.geometry,
    new T.MeshBasicMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  );
  constructor() {
    const indices: number[] = [],
      colors: number[] = [];
    const palette = ink.map((hex) => new T.Color(hex));
    for (let i = 0; i < cords; i++)
      for (let row = 0; row <= segments; row++)
        for (let col = 0; col < bands.length; col++) {
          const n = colors.length / 3;
          const color = palette[col];
          colors.push(color.r, color.g, color.b);
          if (row && col) indices.push(n - 5, n - 1, n, n - 5, n, n - 4);
        }
    this.geometry.setIndex(indices);
    this.geometry.setAttribute("position", this.positions.setUsage(T.DynamicDrawUsage));
    this.geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    this.mesh.frustumCulled = false;
    this.mesh.material.forceSinglePass = true;
    this.mesh.renderOrder = -0.13;
  }
  draw(rig: PuppetRig, time: number, low: boolean) {
    this.mesh.visible = rig.fallAge < stageRules.landing;
    if (!this.mesh.visible) return;
    let n = 0;
    for (let i = 0; i < cords; i++) {
      const anchor = rig.anchors[i];
      const released = unit((rig.fallAge - stageRules.breakAt - releaseDelays[i]) / 0.31);
      const swing = low ? 0 : Math.sin(time * 2.55 + i) * 22;
      const reach = (i - 2) * 175 + (350 - anchor.x) * 0.27;
      for (let row = 0; row <= segments; row++) {
        const f = row / segments;
        const bend = low ? 0 : released * (1 - released) * Math.sin(f * 22 + i) * 175;
        const x = anchor.x + reach * f + swing * f * (1 - f) * 3 + bend;
        const y = anchor.y - 4300 * (f + released * released);
        for (const dx of bands) this.positions.setXYZ(n++, x + dx * (row === 0 ? 1.4 : 1), y, 0);
      }
    }
    this.positions.needsUpdate = true;
  }
  dispose() {
    this.mesh.material.dispose();
    this.geometry.dispose();
  }
}

class StageMarks {
  private readonly ctx = archiveCanvas(384, 320);
  private readonly tex = archiveTexture(this.ctx);
  readonly mesh = new T.Mesh(
    new T.PlaneGeometry(12, 10),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      map: this.tex,
      fog: false,
      toneMapped: false,
    }),
  );
  private tick = -1;
  constructor() {
    this.tex.generateMipmaps = false;
    this.tex.minFilter = T.LinearFilter;
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.renderOrder = -0.45;
  }
  draw(state: PuppetCombat, rig: PuppetRig, time: number, low: boolean, x: number, z: number, death: number) {
    this.mesh.position.set(x, 0.06, z);
    const tick = Math.floor(time * (low ? 16 : 30));
    if (this.tick === tick) return;
    this.tick = tick;
    const ctx = this.ctx;
    ctx.setTransform(32, 0, 0, 32, 192, 160);
    ctx.clearRect(-6, -5, 12, 10);
    ctx.save();
    const height = unit(rig.lift / 3);
    ctx.scale(1, 0.62);
    const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 3.45 - height * 0.82);
    shade.addColorStop(0, "#190e16cf");
    shade.addColorStop(0.48, "#2b111877");
    shade.addColorStop(1, "#2c151500");
    ctx.fillStyle = shade;
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
    if (rig.lift > 0.1) {
      // Broken ink strokes locate the ground point below the suspended feet.
      ctx.lineCap = "round";
      ctx.globalAlpha = unit(rig.lift * 2) * 0.7;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + (low ? 0 : time * 0.46);
        ctx.beginPath();
        ctx.arc(0, 0, 1.8, a, a + 1.03);
        ctx.strokeStyle = "#391722";
        ctx.lineWidth = 0.085;
        ctx.stroke();
        ctx.strokeStyle = "#ffe0a5";
        ctx.lineWidth = 0.032;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else {
      for (let i = 0; i < 2; i++) {
        const foot = rig.feet[i];
        const high = rig.footHeight[i];
        ctx.globalAlpha = 1 - 0.8 * high;
        ctx.fillStyle = "#240e18a3";
        ctx.beginPath();
        ctx.ellipse(
          (foot.x - 350) * puppetScale,
          ((foot.y - 704 + 65 * high) * puppetScale) / 0.786,
          0.54,
          0.21,
          0,
          0,
          2 * Math.PI,
        );
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    const step = time - state.lastStep;
    if (!low && step >= 0 && step < 0.38) {
      ctx.save();
      ctx.translate(state.stepX - x, state.stepZ - z);
      ctx.globalAlpha = 1 - step / 0.38;
      ctx.fillStyle = "#39131d";
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4,
          d = 0.32 + step * (1 + (i % 4));
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d * 0.62, 0.15, 0.045, a, 0, 2 * Math.PI);
        ctx.fill();
      }
      ctx.restore();
    }
    const age = death >= 0 ? death - 0.42 : time - state.landingAt;
    if (age >= 0 && age < 1.1) {
      const t = age / 1.1,
        expand = 1 - (1 - unit(age * 2.5)) ** 3;
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = "#22111b";
      if (!low) {
        // A low breaking wave, then splinters on short ballistic arcs.
        ctx.save();
        ctx.scale(1, 0.68);
        ctx.globalAlpha = unit(1 - age * 2);
        for (let j = 0; j < 13; j++) {
          const a = j * 0.485;
          ctx.beginPath();
          ctx.arc(0, 0, expand * (4.45 + 0.3 * Math.sin(j)), a, a + 0.39);
          ctx.lineWidth = 0.21 * (1 - t);
          ctx.strokeStyle = "#3b1816";
          ctx.stroke();
          ctx.lineWidth = 0.085;
          ctx.strokeStyle = "#ffdfad";
          ctx.stroke();
        }
        ctx.restore();
        for (let j = 0; j < 20; j++) {
          const f = unit(age / (0.48 + 0.27 * Math.abs(Math.cos(5 * j))));
          if (f === 1) continue;
          const a = j * 2.4;
          const d = 1 + f * (2 + 2 * Math.abs(Math.sin(j * 5.1)));
          ctx.save();
          ctx.translate(Math.cos(a) * d, Math.sin(a) * d * 0.55 - f * (1 - f) * (4 + (j % 5)));
          ctx.rotate(a + f * 9);
          ctx.beginPath();
          ctx.moveTo(-0.27, 0);
          ctx.lineTo(0.17, -0.07);
          ctx.lineTo(0.26, 0.09);
          ctx.closePath();
          ctx.fillStyle = j % 2 ? "#a84b25" : "#ffd484";
          ctx.fill();
          ctx.strokeStyle = "#36161d";
          ctx.lineWidth = 0.05;
          ctx.stroke();
          ctx.restore();
        }
      }
      for (let i = 0; i < (low ? 12 : 52); i++) {
        const a = i * 2.4;
        const d = (1.8 + 2.32 * Math.abs(Math.sin(i * 13.71))) * expand;
        const dx = Math.cos(a),
          dz = Math.sin(a);
        ctx.beginPath();
        ctx.ellipse(
          dx * d,
          dz * d * 0.69,
          0.26 + (0.53 * (i % 5)) / 5,
          0.035 + (0.095 * (i % 7)) / 7,
          a,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        if (i % 3 === 0) {
          ctx.beginPath();
          ctx.moveTo(dx * 0.45, dz * 0.5);
          ctx.lineTo(dx * d * 0.61 + 0.17, dz * d * 0.44);
          ctx.lineTo(dx * d, dz * d * 0.72);
          ctx.strokeStyle = "#391b1a";
          ctx.lineWidth = 0.055;
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }
    this.tex.needsUpdate = true;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.tex.dispose();
  }
}

export class PuppetStage {
  private readonly root = new T.Group();
  private readonly rig = new PuppetRig();
  private readonly strings = new Strings();
  private readonly ground = new StageMarks();
  private texture?: T.Texture;
  constructor(scene: T.Scene) {
    const sheet = new T.Group();
    sheet.scale.set(puppetScale, -puppetScale, puppetScale);
    sheet.position.set(-350 * puppetScale, 782 * puppetScale, 0);
    sheet.add(this.rig.mesh, this.strings.mesh);
    this.root.add(sheet);
    scene.add(this.root, this.ground.mesh);
    this.hide();
  }

  prepare(loader: T.TextureLoader) {
    if (this.texture) return;
    this.texture = loader.load(body);
    this.texture.colorSpace = T.SRGBColorSpace;
    this.rig.mesh.material.map = this.texture;
  }

  hide() {
    this.root.visible = this.ground.mesh.visible = false;
  }

  draw(
    g: Game,
    camera: T.Camera,
    time: number,
    low: boolean,
    x: number,
    z: number,
    { flash = 0, entry = descent.duracionSegundos, death = -1 }: {
      flash?: number;
      entry?: number;
      death?: number;
    },
  ) {
    if (!this.texture?.image || death > 1.35) return;
    this.root.visible = this.ground.mesh.visible = true;
    this.root.position.set(x, 0.05, z);
    this.root.quaternion.copy(camera.quaternion);
    const state = g.bossAttacks.puppet;
    this.rig.sample(state, time, low, entry, death);
    const fade = unit((1.35 - death) / 0.68);
    const overlap =
      unit((4.3 - Math.abs(x - g.player.x)) * 0.8) * unit(z - g.player.z) * unit(12 - (z - g.player.z));
    const mat = this.rig.mesh.material;
    mat.opacity = fade * (1 - 0.32 * overlap);
    const rage = unit((this.rig.fallAge - stageRules.landing) / 0.28);
    mat.color.setRGB(1 + 0.08 * rage, 1 - 0.18 * rage, 1 - 0.135 * rage);
    if (!low) mat.color.addScalar(Math.min(0.44, flash * 2.2));
    this.strings.draw(this.rig, time, low);
    this.ground.mesh.material.opacity = fade;
    this.ground.draw(state, this.rig, time, low, x, z, death);
  }

  dispose() {
    this.root.removeFromParent();
    this.ground.mesh.removeFromParent();
    this.texture?.dispose();
    this.rig.dispose();
    this.strings.dispose();
    this.ground.dispose();
  }
}
