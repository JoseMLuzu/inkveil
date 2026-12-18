import { WalkAura } from "./walk-aura";
import { SideWalk, sideSize } from "./side-walk";
import { AtlasCharacter } from "./atlas-character";
import type { CharacterId } from "./character-config";
import * as T from "three";
import { pilgrimSheets as sheets } from "./pilgrim-sheets";
import { preloadImage } from "./image-preload";
import { C, clamp } from "./config";
import { PeregrinoAura } from "./peregrino-aura";
import type { Player } from "./player";
import {
  type Facing,
  facingArt,
  facingForMotion,
  gaitAt,
  idle,
  idleUV,
  walk,
  walkCycle,
  walkFrame,
  walkStart,
  walkUV,
} from "./peregrino-animation";

import { PLAYER_VISUAL_HEIGHT as SPRITE_HEIGHT } from "./enemy-clips";

const silhouette = { width: 1.09, height: 0.95 };


type Sheet = keyof typeof sheets;

export class Character {
  readonly root = new T.Group();
  readonly illustrated: AtlasCharacter;
  private readonly material = new T.SpriteMaterial({
    color: 0xffffff,
    toneMapped: false,
    transparent: true,
    alphaTest: 0.075,
    depthTest: true,
    depthWrite: false,
  });
  readonly sprite = new T.Sprite(this.material);
  private readonly inkReveal = { value: 1 };
  private readonly cellUV = { value: new T.Vector4() };
  private readonly scarfMotion = { value: 0 };
  private readonly scarfSide = { value: 1 };
  private readonly shadowTime = { value: 0 };
  private readonly shadowAura = { value: 0 };
  private readonly trail: WalkAura;
  private readonly aura: PeregrinoAura;
  private player?: Player;
  private readonly textures: Record<Sheet, T.Texture>;
  private readonly ready = new Set<Sheet>();
  private displayed?: Facing;
  private facing: Facing = "down";
  private frame = -1;
  private moving = false;
  private movement = 0;
  private lean = 0;
  private scarfPhase = 0;
  private lastStop = -1;
  private size = 1;
  private readonly side = new SideWalk("peregrino");
  private distance = 0;
  private lastTime = 0;
  private lastX = 0;
  private lastZ = 0;
  private readonly shadow = new T.Mesh(
    new T.PlaneGeometry(1.38, 0.87),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { shadowTime: this.shadowTime, shadowAura: this.shadowAura },
      vertexShader: `
        varying vec2 shadowUv;
        void main() {
          shadowUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec2 shadowUv;
        uniform float shadowTime;
        uniform float shadowAura;
        void main() {
          vec2 p = shadowUv - 0.5;
          float angle = atan(p.y, p.x + 0.0001);
          float swell = sin(shadowTime * 1.5) * 0.045 + sin(angle * 3.0 + shadowTime * 0.9) * 0.036;
          float falloff = 1.0 - smoothstep(0.0, 0.48 + swell * shadowAura, length(p));
          float fringe = (1.0 - smoothstep(0.38, 0.48, length(p))) *
            smoothstep(0.21, 0.36, length(p));
          gl_FragColor = vec4(0.034, 0.022, 0.045, 0.75 * falloff + fringe * shadowAura * 0.10);
        }
      `,
    }),
  );

  constructor(cameraUpY: number) {
    this.illustrated = new AtlasCharacter(this.root, Math.sqrt(1 - cameraUpY ** 2));
    this.trail = new WalkAura(cameraUpY, this.root);
    this.aura = new PeregrinoAura(cameraUpY);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.04;
    this.sprite.visible = false;
    this.sprite.position.y = 0.025;
    this.root.add(this.shadow, this.aura.root, this.sprite);
    const loader = new T.TextureLoader();
    this.textures = {
      front: this.load(loader, "front"),
      side: this.load(loader, "side"),
      back: this.load(loader, "back"),
      idle: this.load(loader, "idle"),
    };
    this.material.onBeforeCompile = (shader) => {
      shader.uniforms.inkReveal = this.inkReveal;
      shader.uniforms.peregrinoCell = this.cellUV;
      shader.uniforms.scarfMotion = this.scarfMotion;
      shader.uniforms.scarfSide = this.scarfSide;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `
          #include <common>
          uniform float inkReveal;
          uniform vec4 peregrinoCell;
          uniform float scarfMotion;
          uniform float scarfSide;
          `,
        )
        .replace(
          "#include <map_fragment>",
          `
          vec2 cell = (vMapUv - peregrinoCell.xy) / peregrinoCell.zw;
          // Move the scarf tip within its cell while keeping the hat and boots anchored.
          float tip = smoothstep(0.67, 0.96, 0.5 + (cell.x - 0.5) * scarfSide);
          float scarfBand = smoothstep(0.43, 0.55, cell.y) *
            (1.0 - smoothstep(0.68, 0.73, cell.y));
          // A small sway along the hem leaves the center of each boot planted.
          float hem = smoothstep(.1, .32, cell.y) * (1. - smoothstep(.32, .5, cell.y));
          float outer = smoothstep(.08, .32, abs(cell.x - .5));
          vec2 swayed = clamp(cell + vec2(hem * outer * scarfMotion * .31,
            scarfMotion * tip * scarfBand * (.65 + .35 * sin(cell.x * 16. + scarfMotion * 26.))), 0., 1.);
          diffuseColor *= texture2D(map, peregrinoCell.xy + swayed * peregrinoCell.zw);

          if (inkReveal < 0.999) {
            float fringe = sin(cell.x * 19.0) * 0.018 + sin(cell.x * 73.0) * 0.008;
            float inkHeight = inkReveal * 1.13 - cell.y + fringe;
            diffuseColor.a *= smoothstep(-0.035, 0.035, inkHeight);
            diffuseColor.rgb = mix(vec3(0.033, 0.021, 0.038), diffuseColor.rgb,
              smoothstep(0.04, 0.32, inkHeight));
          }
        `,
        );
    };
  }

  private load(loader: T.TextureLoader, sheet: Sheet) {
    const texture = loader.load(
      sheets[sheet],
      () => this.ready.add(sheet),
      undefined,
      (error) =>
        console.error(
          "No se pudo cargar la vista del Peregrino.",
          sheet,
          error,
        ),
    );
    texture.colorSpace = T.SRGBColorSpace;
    texture.magFilter = T.LinearFilter;
    texture.minFilter = sheet === "side" ? T.LinearMipmapLinearFilter : T.LinearFilter;
    texture.generateMipmaps = sheet === "side";
    return texture;
  }

  async prepare(id: CharacterId = "peregrino") {
    if (id !== "peregrino") return this.illustrated.prepare(id);
    await Promise.all((Object.keys(sheets) as Sheet[]).map(async (sheet) => {
      if (this.ready.has(sheet)) return;
      const texture = this.textures[sheet];
      texture.image = await preloadImage(sheets[sheet]);
      texture.needsUpdate = true;
      this.ready.add(sheet);
    }));
  }

  private pose(direction: Facing, frame: number) {
    // Show the first available pose while the idle texture loads.
    if (frame < 0 && !this.ready.has("idle")) frame = walkFrame(walkStart);
    if (frame >= 0 && !this.ready.has(facingArt[direction].sheet))
      direction = "down";
    const view = facingArt[direction];
    const resting = frame < 0;
    const sheet = resting ? "idle" : view.sheet;
    if (
      !this.ready.has(sheet) ||
      (this.displayed === direction && this.frame === frame)
    )
      return;

    this.displayed = direction;
    this.frame = frame;
    const rect = resting ? idleUV(direction) : walkUV(frame);
    const lateral = sheet === "side";
    const flip = lateral ? direction === "left" : view.flipX;
    const texture = this.textures[sheet];
    texture.offset.set(flip ? rect.u + rect.width : rect.u, rect.v);
    texture.repeat.set(flip ? -rect.width : rect.width, rect.height);
    this.material.map = texture;
    this.sprite.visible = true;
    this.cellUV.value.set(rect.u, rect.v, rect.width, rect.height);
    this.scarfSide.value =
      direction === "up" && frame >= 2 && frame <= 4 ? -1 : 1;
    const layout = resting ? idle : walk;
    const sole = resting ? idle.sole : view.soles[frame];
    this.size = (SPRITE_HEIGHT * layout.cell) / layout.visibleHeight;
    if (lateral) {
      const { anchor } = this.side.frame;
      this.sprite.center.set(flip ? 1 - anchor.x : anchor.x, 1 - anchor.y);
    } else this.sprite.center.set(walk.anchorX, 1 - sole / layout.cell);
  }

  update(
    p: Player,
    time: number,
    low: boolean,
    { x, z }: Pick<Player, "x" | "z">,
    reveal = 1,
  ) {
    this.inkReveal.value = reveal;
    this.root.position.set(x, 0, z);
    this.root.visible = reveal > 0;
    this.root.scale.set(1 + (1 - reveal) * 0.13, 0.35 + reveal * 0.65, 1);

    const elapsed = time - this.lastTime;
    if (p !== this.player || elapsed < 0 || p.hp <= 0 || reveal < 1) {
      this.side.reset();
      this.facing = "down";
      this.moving = false;
      this.distance = this.movement = this.lean = this.scarfPhase = 0;
      this.lastStop = -1;
    } else if (elapsed > 0) {
      const dx = x - this.lastX;
      const dz = z - this.lastZ;
      const travel = Math.hypot(dx, dz);
      const wasMoving = this.moving;
      this.moving = travel > 1e-5;
      if (this.moving) {
        this.side.advance(elapsed, travel);
        this.facing = facingForMotion(dx, dz, this.facing);
        this.distance = wasMoving
          ? (this.distance + travel) % walkCycle
          : walkStart;
      } else if (wasMoving) {
        this.side.reset();
        this.lastStop = time;
      }

      const easing = 1 - Math.exp(-elapsed * 23);
      this.movement +=
        (clamp(travel / (elapsed * C.speed), 0, 1) - this.movement) * easing;
      this.lean +=
        (clamp(dx / (elapsed * C.speed), -1, 1) - this.lean) * easing;
      this.scarfPhase =
        (this.scarfPhase + elapsed * (6 + 6 * this.movement)) % (Math.PI * 2);
    }
    this.lastTime = time;
    this.lastX = x;
    this.lastZ = z;
    const lateral = this.moving && facingArt[this.facing].sheet === "side";
    this.pose(this.facing, lateral ? this.side.index : this.moving ? walkFrame(this.distance) : -1);

    const animated = !low && p.hp > 0 && reveal >= 1 && !lateral;
    const pace = animated && this.moving ? this.movement : 0;
    const gait = gaitAt(this.distance);
    const lift = (1 - gait.plant) * 0.5 * pace;
    const breath = animated ? Math.sin(time * 3.4) * (1 - this.movement) : 0;
    const stopAge = time - this.lastStop;
    const settle =
      animated && !this.moving
        ? Math.sin(stopAge * 23) * Math.exp(-stopAge * 16)
        : 0;
    const stretch =
      -gait.plant * pace * 0.034 + breath * 0.011 - settle * 0.095;
    this.material.rotation = animated
      ? -this.lean * 0.075 + gait.sway * pace * 0.021 + breath * 0.007
      : 0;
    this.scarfMotion.value = animated
      ? Math.sin(this.scarfPhase) * (0.023 + this.movement * 0.042) +
        settle * 0.11
      : 0;
    this.sprite.position.y = 0.025 + lift * 0.085;
    this.sprite.scale.set(
      this.size * silhouette.width * (1 - stretch * 0.52),
      this.size * silhouette.height * (1 + stretch),
      1,
    );
    if (lateral) this.sprite.scale.set(sideSize, sideSize, 1);
    this.shadow.scale.set(1 - lift * 0.12 + settle * 0.11, 1 - lift * 0.1, 1);

    const flicker =
      p.hp > 0 && p.invincible > 0 && !low && Math.floor(time * 16) % 2 === 1;
    this.material.opacity = reveal * (flicker ? 0.58 : 1);
  }

  showBody(visible: boolean) {
    this.sprite.visible = visible && this.displayed !== undefined;
  }

  updateAura(player: Player, time: number, enabled: boolean, reduced: boolean) {
    const pilgrim = player.characterId === "peregrino";
    const heading = pilgrim
      ? (this.moving && this.sprite.visible && facingArt[this.facing].sheet === "side" ? (this.facing === "left" ? -1 : 1) : 0)
      : this.illustrated.walkHeading;
    const active = enabled && player.hp > 0;
    if (this.player !== player) this.trail.draw(player.characterId, time, 0);
    this.trail.draw(player.characterId, time, active && !reduced ? heading : 0);
    const visible = active && this.sprite.visible && !heading;
    if (player !== this.player || (this.aura.root.visible && !visible))
      this.aura.reset(time);
    this.player = player;
    this.aura.root.visible = visible;
    this.shadowTime.value = time;
    this.shadowAura.value = visible && !reduced ? 1 : 0;
    if (visible)
      this.aura.draw(
        time,
        reduced,
        this.moving,
        this.sprite,
        this.displayed ?? this.facing,
      );
  }

  dispose() {
    this.trail.dispose();
    this.aura.dispose();
    this.illustrated.dispose();
    for (const texture of Object.values(this.textures)) texture.dispose();
    this.material.dispose();
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
    this.root.removeFromParent();
  }
}
