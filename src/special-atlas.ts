import * as T from "three";
import tachaduraCast from "/assets/player/specials/tachadura_cast.png?url";
import tachaduraEffect from "/assets/player/specials/tachadura_fx.png?url";
import narrativeCast from "/assets/player/specials/pausa_cast.png?url";
import narrativeEffect from "/assets/player/specials/pausa_fx.png?url";
import { preloadImage } from "./image-preload";
import { specialTile, type SpecialClip } from "./special-animation";

const artwork: Record<SpecialClip, string> = {
  tachadura_cast: tachaduraCast, tachadura_fx: tachaduraEffect,
  pausa_cast: narrativeCast, pausa_fx: narrativeEffect,
};

export class SpecialAtlas {
  private texture?: T.Texture;
  private lastIndex = -1;
  private lastMirror = false;
  private anchor = { x: 0.5, y: 0.5 };

  constructor(private readonly clip: SpecialClip) {}

  async prepare() {
    if (this.texture) return;
    const image = await preloadImage(artwork[this.clip]);
    if (this.texture) return;
    const texture = new T.Texture(image);
    texture.colorSpace = T.SRGBColorSpace;
    texture.minFilter = texture.magFilter = T.LinearFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    this.texture = texture;
  }

  frame(index: number, mirror = false) {
    const texture = this.texture;
    if (!texture || index < 0) return undefined;
    if (this.lastIndex !== index || this.lastMirror !== mirror) {
      const image = texture.image as HTMLImageElement;
      const tile = specialTile(this.clip, index, image.naturalWidth, image.naturalHeight, mirror);
      texture.offset.set(tile.u, tile.v);
      texture.repeat.set(tile.width, tile.height);
      this.anchor.x = tile.anchorX;
      this.anchor.y = tile.anchorY;
      this.lastIndex = index;
      this.lastMirror = mirror;
    }
    return { texture, anchor: this.anchor };
  }

  dispose() {
    this.texture?.dispose();
  }
}

export interface SpecialGesture {
  atlas: SpecialAtlas;
  frame: number;
  opacity: number;
  direction?: { x: number; z: number };
  smear?: boolean;
  compression?: number;
}
