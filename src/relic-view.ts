import * as T from "three";
import type { Game } from "./model";
import type { Character } from "./character";
import { Relic as R, relics } from "./relics";
import { relicArt } from "./relic-art";

type Point = { x: number; z: number };
const atlasIds = new Set<number>([
  R.Inkwell,
  R.Quill,
  R.Scroll,
  R.Candle,
  R.Clock,
  R.Eye,
  R.Seal,
  R.Heart,
  R.Thorns,
  R.Pact,
  R.Wither,
  R.Price,
  R.Martyr,
]);
export class RelicView {
  private pool: T.Sprite[] = [];
  private count = 0;
  private textures = new Map<string, T.Texture>();
  private loader = new T.TextureLoader();
  constructor(private scene: T.Scene) {}
  private texture(key: string) {
    let t = this.textures.get(key);
    if (!t) {
      t = this.loader.load(relicArt[key]);
      t.colorSpace = T.SRGBColorSpace;
      this.textures.set(key, t);
    }
    return t;
  }
  private picture(
    map: T.Texture | null,
    p: Point,
    y: number,
    w: number,
    h: number,
    opacity: number,
    color = 0xffffff,
  ) {
    let s = this.pool[this.count++];
    if (!s) {
      s = new T.Sprite(
        new T.SpriteMaterial({
          transparent: true,
          depthWrite: false,
          depthTest: false,
          toneMapped: false,
          fog: false,
        }),
      );
      this.scene.add(s);
      this.pool.push(s);
    }
    s.visible = true;
    s.position.set(p.x, y, p.z);
    s.scale.set(w, h, 1);
    s.center.set(0.5, 0.5);
    const m = s.material;
    if (!!m.map !== !!map) m.needsUpdate = true;
    m.map = map;
    m.color.setHex(color);
    m.opacity = opacity;
    m.rotation = 0;
    return s;
  }
  draw(g: Game, hero: Character, camera: T.OrthographicCamera, low: boolean) {
    for (let i = 0; i < this.count; i++) this.pool[i].visible = false;
    this.count = 0;
    const { decoy, cues } = g.relic;
    if (!decoy && !cues.length) return;
    const body = g.player.characterId === "peregrino" ? hero.sprite : hero.illustrated.body;
    const ghost = (p: Point, opacity: number) => {
      if (!body.material.map) return;
      const s = this.picture(body.material.map, p, 0.03, body.scale.x, body.scale.y, opacity, 0x4a242a);
      s.center.copy(body.center);
    };
    const threads = (p: Point, links: number[], opacity: number) => {
      for (const id of links) {
        const e = g.enemies.find((e) => e.id === id && e.hp > 0);
        if (!e) continue;
        const x = e.x - p.x,
          z = (e.z - p.z) * camera.matrixWorld.elements[6];
        const s = this.picture(
          null,
          { x: (e.x + p.x) / 2, z: (e.z + p.z) / 2 },
          0.56,
          Math.hypot(x, z),
          0.042,
          opacity,
          0x831527,
        );
        s.material.rotation = Math.atan2(z, x);
      }
    };
    if (decoy) {
      const fade = Math.min(1, (decoy.ends - g.time) * 4);
      ghost(decoy, 0.58 * fade);
      threads(decoy, decoy.links, 0.8 * fade);
      this.picture(
        this.texture(relics[decoy.links.length ? R.Dance : R.Mask].icono),
        decoy,
        1.84,
        0.56,
        0.56,
        fade,
      );
    }
    for (const c of cues) {
      const t = (g.time - c.at) * 0.75;
      const p = g.player;
      const fade = Math.min(1, (1 - t) * 4);
      if (c.id === R.Inkwell || c.id === R.Pact) {
        const u = 1 - (1 - t) ** 3;
        const drop = { x: c.x + (p.x - c.x) * u, z: c.z + (p.z - c.z) * u };
        const h = 0.8 + Math.sin(u * Math.PI);
        this.picture(null, drop, h, 0.17, 0.17, fade, 0x771830).material.rotation = Math.PI / 4;
      } else if (c.id === R.Thread) {
        if (t < 0.4) threads(g.enemies.find((e) => e.id === c.target) ?? c, c.links ?? [], 0.8 - 2 * t);
      } else if (c.id === R.Mirror || c.id === R.Author) {
        ghost({ x: p.x - (low ? 0.85 : 1.3 * Math.sin(Math.PI * t)), z: p.z + 0.1 }, 0.46 * fade);
      }
      if (atlasIds.has(c.id)) {
        // Each sheet shares UVs, so keep the latest activation for that sheet.
        if (cues.some((other) => other.id === c.id && other.at > c.at)) continue;
        const map = this.texture(relics[c.id].niveles[c.level - 1].atlas);
        const frame = Math.min(15, Math.floor(16 * t));
        map.repeat.set(0.25, 0.25);
        map.offset.set((frame % 4) / 4, 0.75 - Math.floor(frame / 4) / 4);
        const target = c.id === R.Eye || c.id === R.Price;
        const anchor = target
          ? (g.enemies.find((e) => e.id === c.target) ?? c)
          : c.id === R.Clock || c.id === R.Wither
            ? c
            : p;
        const scale = low ? 0.013 : 0.022;
        this.picture(
          map,
          { x: anchor.x - (target ? 70 * scale : 0), z: anchor.z },
          target ? 0.78 + 9 * scale : 0.88,
          256 * scale,
          180 * scale,
          low ? 0.46 : 0.85,
        );
      }
    }
  }
  dispose() {
    for (const s of this.pool) {
      this.scene.remove(s);
      s.material.dispose();
    }
    for (const t of this.textures.values()) t.dispose();
    this.textures.clear();
    this.pool.length = this.count = 0;
  }
}
