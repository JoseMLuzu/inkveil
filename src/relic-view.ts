import * as T from "three";
import type { Game } from "./model";
import type { Character } from "./character";
import { Relic as R, relics } from "./relics";
import { relicArt } from "./relic-art";
import { relicEffectArt } from "./relic-activation-art";
import { relicAnimationAge } from "./relic-animation";
import { tuning } from "./relic-combat";
import { preloadImage } from "./image-preload";
import { paint, type RelicPoint } from "./relic-vfx.mjs";

type Point = { x: number; z: number };
const logicalPixelsPerUnit = 39;

export class RelicView {
  private readonly canvas = document.createElement("canvas");
  private readonly ctx = this.canvas.getContext("2d")!;
  private readonly texture = new T.CanvasTexture(this.canvas);
  private readonly plane = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({
    map: this.texture, transparent: true, depthWrite: false, depthTest: false,
    toneMapped: false, fog: false,
  }));
  private readonly ghosts: T.Sprite[] = [];
  private used = 0;
  private readonly vector = new T.Vector3();
  private readonly art: Record<string, HTMLImageElement> = {};
  private readonly requested = new Set<string>();

  constructor(private readonly scene: T.Scene) {
    this.texture.colorSpace = T.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = T.LinearFilter;
    this.plane.visible = false;
    this.plane.frustumCulled = false;
    // Keep the warning geometry and characters above decorative effects.
    this.plane.renderOrder = -.6;
    scene.add(this.plane);
    for (const [key, url] of Object.entries(relicEffectArt)) this.load(key, url);
  }

  private load(key: string, url: string) {
    if (this.requested.has(key)) return;
    this.requested.add(key);
    void preloadImage(url).then(image => { this.art[key] = image; })
      .catch(() => this.requested.delete(key));
  }

  private ghost(body: T.Sprite, p: Point, opacity: number) {
    if (!body.material.map) return;
    let sprite = this.ghosts[this.used++];
    if (!sprite) {
      sprite = new T.Sprite(new T.SpriteMaterial({
        transparent: true, depthWrite: false, toneMapped: false, fog: false,
        color: 0x4a242a,
      }));
      this.scene.add(sprite);
      this.ghosts.push(sprite);
    }
    sprite.visible = true;
    sprite.material.opacity = opacity;
    if (!sprite.material.map) sprite.material.needsUpdate = true;
    sprite.material.map = body.material.map;
    sprite.position.set(p.x, .03, p.z);
    sprite.scale.copy(body.scale);
    sprite.center.copy(body.center);
  }

  draw(g: Game, hero: Character, camera: T.OrthographicCamera, low: boolean) {
    for (let i = 0; i < this.used; i++) this.ghosts[i].visible = false;
    this.used = 0;
    const { decoy, cues } = g.relic;
    for (const id of Object.keys(g.build.relics ?? {})) {
      this.load(id, relicArt[relics[Number(id)].icono]);
    }
    this.plane.visible = !!decoy || cues.length > 0;
    if (!this.plane.visible) return;

    const width = (camera.right - camera.left) / camera.zoom;
    const height = (camera.top - camera.bottom) / camera.zoom;
    const logicalWidth = width * logicalPixelsPerUnit;
    const logicalHeight = height * logicalPixelsPerUnit;
    const aspect = width / height;
    const longestSide = low ? 640 : 1100;
    const pixelWidth = Math.max(1, Math.round(longestSide * Math.min(1, aspect)));
    const pixelHeight = Math.max(1, Math.round(longestSide * Math.min(1, 1 / aspect)));
    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pixelWidth, pixelHeight);
    ctx.setTransform(pixelWidth / logicalWidth, 0, 0, pixelHeight / logicalHeight, 0, 0);
    ctx.globalAlpha = low ? .58 : .88;

    const project = (p: Point, y = .9): RelicPoint => {
      this.vector.set(p.x, y, p.z).project(camera);
      return [(this.vector.x + 1) * logicalWidth / 2, (1 - this.vector.y) * logicalHeight / 2];
    };
    const enemy = (id: number | undefined) => g.enemies.find(e => e.id === id && e.hp > 0);
    const body = g.player.characterId === "peregrino" ? hero.sprite : hero.illustrated.body;
    const player = project(g.player);
    if (decoy) {
      const fade = Math.min(1, (decoy.ends - g.time) * 4);
      this.ghost(body, decoy, .58 * fade);
      const origin = project(decoy);
      for (const id of decoy.links) {
        const e = enemy(id);
        if (!e) continue;
        const end = project(e);
        ctx.save();
        ctx.globalAlpha *= fade * .82;
        ctx.beginPath();
        ctx.moveTo(...origin);
        ctx.lineTo(...end);
        ctx.lineWidth = 3;
        ctx.strokeStyle = "#301019";
        ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "#a72342";
        ctx.stroke();
        ctx.restore();
      }
    }
    for (const c of low ? cues.slice(-5) : cues) {
      this.load(String(c.id), relicArt[relics[c.id].icono]);
      if (c.id === R.Price || c.id === R.Seal) this.load("7", relicArt[relics[R.Seal].icono]);
      const age = relicAnimationAge(c.id, g.time - c.at, tuning.witherSeconds);
      const origin = project(c);
      const target = project(enemy(c.target) ?? c.targetPoint ?? c);
      const center = c.id === R.Wither || c.id === R.Clock ? origin : player;
      const links = (c.links ?? []).flatMap(id => {
        const e = enemy(id);
        return e ? [project(e)] : [];
      });
      if (c.id === R.Thread) links.unshift(target);
      if (c.id === R.Mirror || c.id === R.Author) {
        const fade = Math.max(0, Math.min(1, age / .15, (1.3 - age) * 4));
        this.ghost(body, { x: c.x - (c.id === R.Author ? 1.9 : 1), z: c.z + .1 }, .48 * fade);
      }
      const power = c.id >= R.Pact ? 1.24 : 1 + .09 * (c.level - 1);
      paint(ctx, this.art, c.id, age, {
        player: center, target, origin, links,
        axis: Math.atan2(target[1] - player[1], target[0] - player[0]),
      }, low ? .85 : power);
    }
    this.plane.position.copy(camera.position);
    camera.getWorldDirection(this.vector);
    this.plane.position.addScaledVector(this.vector, 2);
    this.plane.quaternion.copy(camera.quaternion);
    this.plane.scale.set(width, height, 1);
    this.texture.needsUpdate = true;
  }

  dispose() {
    this.scene.remove(this.plane);
    this.plane.geometry.dispose();
    this.plane.material.dispose();
    this.texture.dispose();
    for (const sprite of this.ghosts) {
      this.scene.remove(sprite);
      sprite.material.dispose();
    }
    this.ghosts.length = this.used = 0;
  }
}
