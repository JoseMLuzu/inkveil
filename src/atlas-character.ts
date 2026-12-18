import { sideSize } from "./side-walk";
import * as T from "three";
import { prepareCharacterAtlases } from "./character-atlases";
import { AtlasAnimation, atlasProportions, atlasRatio, type AtlasClip, type AtlasCharacterId } from "./atlas-motion";
import { dashTuning } from "./character-config";
import { C, clamp } from "./config";
import { PLAYER_VISUAL_HEIGHT } from "./enemy-clips";
import type { PlayerAbilities, Point } from "./player-abilities";
import type { RangedInk } from "./ranged-ink";
import { rangedInkWeapons } from "./ranged-ink-config";
import type { Player } from "./player";
import type { SpecialGesture } from "./special-atlas";

const bodySize = PLAYER_VISUAL_HEIGHT * 1.08;
const material = (color: number) => new T.SpriteMaterial({
  color, transparent: true, alphaTest: 0.025, depthWrite: false, toneMapped: false, fog: false,
});

export class AtlasCharacter {
  readonly body = new T.Sprite(material(0xffffff));
  private readonly gesture = new T.Sprite(material(0xffffff));
  private readonly echo = new T.Sprite(material(0x211923));
  private readonly atlases = new Map<AtlasCharacterId, Map<AtlasClip, { body: T.Texture; echo?: T.Texture }>>();
  private animation = new AtlasAnimation("el_borrado");
  private lastPlayer?: Player;
  private lastTime = 0;
  private lean = 0;
  private stride = 0;
  private pace = 0;
  private lastX = 0;
  private lastZ = 0;
  walkHeading = 0;
  private dashId = -1;
  private readonly echoSize = new T.Vector3();
  private displayedClip?: AtlasClip;

  constructor(root: T.Group, private readonly cameraUpY: number) {
    this.body.visible = this.echo.visible = this.gesture.visible = false;
    this.body.position.y = this.echo.position.y = 0.025;
    this.echo.renderOrder = -1;
    root.add(this.echo, this.body, this.gesture);
  }

  async prepare(id: AtlasCharacterId) {
    const images = await prepareCharacterAtlases(id);
    if (this.atlases.has(id)) return;
    const sheets = new Map<AtlasClip, { body: T.Texture; echo?: T.Texture }>();
    const shared = new Map<HTMLImageElement, { body: T.Texture; echo?: T.Texture }>();
    for (const [clip, image] of images) {
      const cached = shared.get(image);
      if (cached) {
        sheets.set(clip, cached);
        continue;
      }
      const texture = new T.Texture(image);
      texture.colorSpace = T.SRGBColorSpace;
      const profile = clip === "walk_right" || clip === "walk_left";
      texture.magFilter = T.LinearFilter;
      texture.minFilter = profile ? T.LinearMipmapLinearFilter : T.LinearFilter;
      texture.generateMipmaps = profile;
      texture.needsUpdate = true;
      const echo = id === "el_borrado" || id === "el_cartografo" ? texture.clone() : undefined;
      const sheet = { body: texture, echo };
      shared.set(image, sheet);
      sheets.set(clip, sheet);
    }
    this.atlases.set(id, sheets);
  }

  draw(
    p: Player,
    pose: Point,
    time: number,
    abilities: PlayerAbilities,
    visible: boolean,
    low: boolean,
    casting: SpecialGesture | undefined,
    reveal: number,
    ranged: RangedInk,
  ) {
    const id = p.characterId;
    this.walkHeading = 0;
    this.gesture.visible = false;
    if (id === "peregrino" || !visible) {
      this.body.visible = this.echo.visible = false;
      return;
    }
    const dx = pose.x - this.lastX;
    const dz = pose.z - this.lastZ;
    if (this.lastPlayer !== p || time < this.lastTime) {
      this.animation = new AtlasAnimation(id);
      this.lean = this.stride = this.pace = 0;
      this.dashId = -1;
      this.displayedClip = undefined;
    } else if (p.hp <= 0) {
      this.animation.advance(0, 0, 0);
    } else if (time > this.lastTime) {
      const dt = time - this.lastTime;
      const travel = Math.hypot(dx, dz);
      this.animation.advance(dt, dx, dz * this.cameraUpY, travel);
      const response = 1 - Math.exp(-dt * 22);
      this.lean += (clamp(dx / (C.speed * dt), -1, 1) - this.lean) * response;
      this.pace += (Math.min(1, travel / (C.speed * dt)) - this.pace) * response;
      this.stride += Math.min(travel, C.speed * dt * 1.5) * 3.65;
    }

    this.lastPlayer = p;
    this.lastTime = time;
    this.lastX = pose.x;
    this.lastZ = pose.z;
    const archer = id === "el_cartografo";
    if (archer && ranged.bow && p.hp > 0) this.animation.aimAtRest(ranged.bowAngle);
    const clip = this.animation.clip;
    const sheets = this.atlases.get(id);
    const atlas = sheets?.get(clip);
    if (!atlas) {
      this.body.visible = this.echo.visible = false;
      return;
    }
    const lateral = this.animation.lateral;
    const ratio = lateral ? 1 : atlasRatio(id);
    const { sourceRect, anchor } = this.animation.frame(low && clip.startsWith("idle"));
    const image = atlas.body.image as HTMLImageElement;
    const u = (sourceRect.x * ratio + 0.5) / image.width;
    const v = 1 - ((sourceRect.y + sourceRect.height) * ratio - 0.5) / image.height;
    const width = (sourceRect.width * ratio - 1) / image.width;
    const height = (sourceRect.height * ratio - 1) / image.height;
    const dash = id === "el_borrado" || (archer && !low) ? abilities.dash : undefined;
    if (dash && this.dashId !== dash.id) {
      const previous = this.body.material.map;
      const stored = sheets?.get(this.displayedClip ?? clip) ?? atlas;
      const echo = stored.echo!;
      echo.offset.copy(previous?.offset ?? stored.body.offset);
      echo.repeat.copy(previous?.repeat ?? stored.body.repeat);
      this.echo.material.color.setHex(archer ? 0x9b3226 : 0x211923);
      this.echo.material.map = echo;
      this.echo.center.copy(this.body.center);
      this.echoSize.copy(this.body.scale);
      this.dashId = dash.id;
    }
    this.displayedClip = clip;
    const flip = this.animation.flip;
    atlas.body.offset.set(flip ? u + width : u, v);
    atlas.body.repeat.set(flip ? -width : width, height);
    this.body.material.map = atlas.body;
    const flicker = !low && p.invincible > 0 && Math.floor(time * 16) % 2;
    this.body.material.opacity = reveal * (flicker ? 0.58 : 1);
    this.body.center.set(flip ? 1 - anchor.x : anchor.x, 1 - anchor.y);
    const animate = !low && !casting && p.hp > 0 && !lateral;
    const spring = animate ? Math.cos(this.stride) * this.pace : 0;
    const kick = archer && animate ? clamp(1 - (time - ranged.lastArrowAt) / rangedInkWeapons.bow.recoil, 0, 1) ** 2 : 0;
    this.body.material.rotation = animate ? -.057 * this.lean + kick * Math.cos(ranged.bowAngle) * .11 : 0;
    this.body.position.y = .025 + (animate ? .041 * (this.pace - spring) : 0);
    const size = bodySize * this.animation.scale;
    const proportions = atlasProportions[id];
    const breath = animate && id === "el_cartografo" ? Math.sin(time * 3.4) * .018 * (1 - this.pace) : 0;
    this.body.scale.set(
      size * proportions.width * (1 + spring * .018 - breath * .4),
      size * proportions.height * (1 - spring * .027 + breath),
      1,
    );
    if (lateral) this.body.scale.set(sideSize, sideSize, 1);
    if (!casting && (clip === "walk_left" || clip === "walk_right")) this.walkHeading = clip === "walk_left" ? -1 : 1;
    this.body.visible = true;
    if (casting && p.hp > 0) this.drawGesture(casting, id);

    const fade = dash ? clamp(1 - (time - dash.started) / dashTuning.afterimage, 0, 1) : 0;
    this.echo.visible = !!dash && p.hp > 0 && fade > 0;
    if (dash && this.echo.visible) {
      this.echo.position.set(dash.origin.x - pose.x, 0.023, dash.origin.z - pose.z);
      this.echo.scale.set(this.echoSize.x * (0.82 + 0.18 * fade), this.echoSize.y * (0.72 + 0.28 * fade), 1);
      this.echo.material.opacity = fade * fade * 0.62;
    }
  }

  private drawGesture(casting: SpecialGesture, id: AtlasCharacterId) {
    const direction = casting.direction;
    const left = direction && Math.abs(direction.x) > 0.15
      ? direction.x < 0
      : this.animation.clip.endsWith("left");
    const frame = casting.atlas.frame(casting.frame, !casting.smear && left);
    if (!frame || casting.opacity <= 0) return;

    if (this.gesture.material.map !== frame.texture) {
      this.gesture.material.map = frame.texture;
      this.gesture.material.needsUpdate = true;
    }
    this.gesture.center.set(frame.anchor.x, 1 - frame.anchor.y);
    if (this.animation.lateral) {
      const shape = atlasProportions[id];
      this.gesture.scale.set(bodySize * shape.width, bodySize * shape.height, 1);
    } else this.gesture.scale.copy(this.body.scale);
    if (casting.compression) {
      this.gesture.scale.x *= 1 + casting.compression * .12;
      this.gesture.scale.y *= 1 - casting.compression * .43;
    }
    this.gesture.position.y = casting.smear ? 0.48 : this.body.position.y;
    this.gesture.material.rotation = casting.smear && direction
      ? Math.atan2(-direction.z * this.cameraUpY, direction.x)
      : 0;
    const opacity = this.body.material.opacity;
    this.gesture.material.opacity = opacity * casting.opacity;
    this.body.material.opacity = opacity * (1 - casting.opacity);
    this.body.visible = this.body.material.opacity > 0;
    this.gesture.visible = true;
  }

  dispose() {
    for (const sheets of this.atlases.values()) {
      for (const atlas of new Set(sheets.values())) {
        atlas.body.dispose();
        atlas.echo?.dispose();
      }
    }
    this.gesture.material.dispose();
    this.body.material.dispose();
    this.echo.material.dispose();
  }
}
