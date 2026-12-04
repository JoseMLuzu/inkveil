import * as T from "three";
import { archiveCanvas, archiveTexture } from "./archive-paper";
import { fusionArt } from "./fusion-art";
import { fusionAnimationDuration, fusionImpactAt, fusionRecipes, type FusionId } from "./fusion-config";
import { clamp } from "./config";
import type { RenderMotion } from "./render-motion";
import type { Game } from "./model";

function manuscriptArt() {
  const ctx = archiveCanvas(96, 96);
  ctx.translate(48, 49);
  ctx.rotate(-0.19);
  const glow = ctx.createRadialGradient(0, 0, 12, 0, 0, 46);
  glow.addColorStop(0, "#c89effdc");
  glow.addColorStop(1, "#9a60a000");
  ctx.fillStyle = glow;
  ctx.fillRect(-47, -47, 94, 94);
  ctx.fillStyle = "#ebcc96";
  ctx.strokeStyle = "#372337";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-19, -29);
  ctx.lineTo(12, -29);
  ctx.lineTo(22, -18);
  ctx.lineTo(19, 27);
  ctx.lineTo(-20, 28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#765243";
  for (let i = 0; i < 3; i++) ctx.fillRect(-12, -16 + 7 * i, 25 - (i % 2) * 5, 2);
  ctx.fillStyle = "#8f3242";
  ctx.beginPath();
  ctx.arc(10, 17, 7, 0, Math.PI * 2);
  ctx.fill();
  return archiveTexture(ctx);
}

export class FusionView {
  private readonly geo = new T.PlaneGeometry(1, 1);
  private readonly sheets = new Map<FusionId, T.Texture>();
  readonly heldPositions = new Map<FusionId, T.Vector3>();
  private readonly facing = new Map<FusionId, number>();
  private lastTime = 0;
  private readonly loader = new T.TextureLoader();
  private readonly weapons: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>[] = [];
  private readonly manuscriptTexture = manuscriptArt();
  private readonly manuscript = new T.Sprite(new T.SpriteMaterial({
    map: this.manuscriptTexture, depthWrite: false, transparent: true, toneMapped: false, fog: false,
  }));

  constructor(scene: T.Scene) {
    for (let i = 0; i < 3; i++) {
      const mesh = new T.Mesh(this.geo, new T.MeshBasicMaterial({
        transparent: true, depthWrite: false, alphaTest: 0.04, toneMapped: false, fog: false,
      }));
      mesh.visible = false;
      mesh.renderOrder = -0.4;
      scene.add(mesh);
      this.weapons.push(mesh);
    }
    this.manuscript.scale.setScalar(2);
    this.manuscript.visible = false;
    scene.add(this.manuscript);
  }

  private texture(id: FusionId) {
    let texture = this.sheets.get(id);
    if (!texture) {
      texture = this.loader.load(fusionArt[id]);
      texture.colorSpace = T.SRGBColorSpace;
      texture.minFilter = T.LinearFilter;
      texture.generateMipmaps = false;
      // La celda de reposo contiene el arma sin el ataque de las otras poses.
      texture.repeat.set(511 / 1536, 511 / 1024);
      texture.offset.set(0.5 / 1536, (512 + 0.5) / 1024);
      this.sheets.set(id, texture);
    }
    return texture;
  }

  draw(g: Game, camera: T.Camera, motion: RenderMotion, low: boolean) {
    const { x, z, time } = motion;
    if (time < this.lastTime) this.facing.clear();
    this.lastTime = time;
    const object = g.pickups.find((pickup) => pickup.kind === "manuscript");
    this.manuscript.visible = object !== undefined;
    if (object) this.manuscript.position.set(object.x, 0.54 + (low ? 0 : Math.sin(time * 4) * 0.13), object.z);

    this.heldPositions.clear();
    let index = 0;
    const baseCount = Object.keys(g.build.weapons).length;
    for (const id of g.build.fusions ?? []) {
      if (id === g.fusionReveal) continue;
      const mesh = this.weapons[index];
      const slot = (baseCount + index) % 3;
      index++;
      const side = slot === 1 ? -1 : 1;
      const phase = time * 5.2 + slot * 2.1;
      const bob = low ? 0 : Math.sin(phase);
      const cast = g.fusionCombat.casts.get(id);
      const age = cast ? Math.max(0, (time - cast.started) * cast.speed) : fusionAnimationDuration;
      const aim = cast?.angle ?? (side === 1 ? 0 : Math.PI);
      const dx = Math.cos(aim);
      const dz = Math.sin(aim);
      const prep = T.MathUtils.smoothstep(age, 0, 0.3) * (1 - T.MathUtils.smoothstep(age, 0.3, fusionImpactAt));
      const release = Math.max(0, 1 - Math.abs((age - fusionImpactAt) / 0.22));
      const weight = 1 - T.MathUtils.smoothstep(age, fusionImpactAt, 0.95);
      let wx = x + side * (slot === 2 ? 0.82 : 1.8);
      let wz = z + (slot === 2 ? -1.1 : 0.13);
      let wy = (slot === 2 ? 1.63 : 1.0) + bob * 0.12;
      let roll = bob * 0.10;
      let size = 2.82;
      let flip = 1;

      switch (fusionRecipes[id].motion) {
        case "guns":
        case "bow": {
          const recoil = clamp((age - 0.33) / 0.075, 0, 1) * (1 - T.MathUtils.smoothstep(age, 0.41, 0.67));
          if (cast && Math.abs(dx) > 0.14) this.facing.set(id, Math.sign(dx));
          flip = this.facing.get(id) ?? side;
          wx += dx * (prep * 0.9 - recoil * 0.65);
          wz += dz * (prep * 0.9 - recoil * 0.65);
          wy += prep * 0.36 + recoil * 0.27;
          roll += flip * (weight * Math.atan2(-dz * 0.78, Math.abs(dx) + 0.25) + recoil * 0.36);
          break;
        }
        case "blades":
        case "rings": {
          const sweep = time * (low ? 0.9 : 1.75) + slot * 2.09 + release * 1.5;
          const radius = 1.72 + release * 1.22;
          wx = x + Math.cos(sweep) * radius;
          wz = z + Math.sin(sweep) * radius;
          wy += release * 0.62;
          roll += sweep * (id === "severed_verse" ? 0.88 : -1.22);
          size += release * 0.73;
          break;
        }
        case "stamp":
          wx += dx * (prep * 0.28 + release * 0.8);
          wz += dz * (prep * 0.28 + release * 0.8);
          wy += prep * 1.4 - release * 0.45;
          roll -= prep * 0.31;
          break;
        case "brush":
          wx += dx * release + dz * (prep * 0.56 - release * 0.77);
          wz += dz * release - dx * (prep * 0.56 - release * 0.77);
          roll += prep * 0.54 - release * 1.02;
          wy += prep * 0.55;
          break;
      }
      const texture = this.texture(id);
      if (!mesh.material.map) mesh.material.needsUpdate = true;
      mesh.material.map = texture;
      mesh.visible = true;
      mesh.position.set(wx, wy, wz);
      this.heldPositions.set(id, mesh.position);
      mesh.quaternion.copy(camera.quaternion);
      mesh.rotateZ(roll);
      mesh.scale.set(flip * size * (1 + prep * 0.07), size * (1 - prep * 0.06), 1);
    }
    for (; index < this.weapons.length; index++) this.weapons[index].visible = false;
  }

  dispose() {
    for (const mesh of this.weapons) mesh.material.dispose();
    for (const texture of this.sheets.values()) texture.dispose();
    this.geo.dispose();
    this.manuscript.material.dispose();
    this.manuscriptTexture.dispose();
  }
}
