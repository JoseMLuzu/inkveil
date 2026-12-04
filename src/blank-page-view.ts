import * as T from "three";
import actorUrl from "/assets/vfx/pagina-en-blanco/peregrino-gesto.png?url";
import waveUrl from "/assets/vfx/pagina-en-blanco/onda.png?url";
import { blankPageRadius, blankPageTiming, type BlankPage } from "./blank-page";
import { clamp } from "./config";
import { PLAYER_VISUAL_HEIGHT } from "./enemy-clips";

// Medidas del atlas de Página en blanco, en píxeles de cada celda.
const cell = 512;
const radiiX = [62, 135, 186, 240, 239, 238];
const radiiY = [61, 111, 151, 174, 172, 164];
const gestureFramesEnd = [0.12, 0.2, 0.28, 0.6, 0.8, 0.98];
const gestureSole = 0.94;
const dissolveFrame = 0.94;

function tile(texture: T.Texture, index: number) {
  // Medio texel de margen para evitar muestrear las celdas contiguas.
  texture.repeat.set((cell - 1) / (cell * 3), (cell - 1) / (cell * 2));
  texture.offset.set((index % 3 + 0.5 / cell) / 3, (1 - Math.floor(index / 3) + 0.5 / cell) / 2);
}

function loaded(texture: T.Texture) {
  const image = texture.image;
  return image instanceof HTMLImageElement && image.naturalWidth > 0;
}

export class BlankPageView {
  private readonly waveMaterial = new T.MeshBasicMaterial({
    transparent: true, depthWrite: false, toneMapped: false, fog: false,
  });
  private readonly actorMaterial = new T.SpriteMaterial({
    transparent: true, depthWrite: false, alphaTest: 0.075, toneMapped: false,
  });
  private readonly stainMaterial = new T.MeshBasicMaterial({
    color: 0xffead3, transparent: true, depthWrite: false, toneMapped: false, fog: false,
  });
  private readonly wave = new T.Mesh(new T.PlaneGeometry(1, 1), this.waveMaterial);
  private readonly actor = new T.Sprite(this.actorMaterial);
  private readonly stain = new T.Mesh(new T.CircleGeometry(1, 48), this.stainMaterial);
  private readonly waveTexture: T.Texture;
  private readonly actorTexture: T.Texture;

  constructor(scene: T.Scene, player: T.Group) {
    const loader = new T.TextureLoader();
    this.waveTexture = this.load(loader, waveUrl);
    this.actorTexture = this.load(loader, actorUrl);
    this.waveMaterial.map = this.waveTexture;
    this.actorMaterial.map = this.actorTexture;
    this.wave.rotation.x = this.stain.rotation.x = -Math.PI / 2;
    this.stain.renderOrder = -3;
    this.wave.renderOrder = -2;
    this.actor.position.y = 0.025;
    this.actor.center.set(0.5, 1 - gestureSole);
    this.actor.scale.set(PLAYER_VISUAL_HEIGHT * 1.18, PLAYER_VISUAL_HEIGHT * 1.04, 1);
    this.wave.visible = this.stain.visible = this.actor.visible = false;
    scene.add(this.stain, this.wave);
    player.add(this.actor);
  }

  private load(loader: T.TextureLoader, url: string) {
    const texture = loader.load(url);
    texture.colorSpace = T.SRGBColorSpace;
    texture.minFilter = T.LinearFilter;
    texture.generateMipmaps = false;
    return texture;
  }

  draw(page: BlankPage | undefined, time: number, low: boolean) {
    const age = page ? Math.max(0, time - page.started) : Infinity;
    const pose = gestureFramesEnd.findIndex((end) => age < end);
    this.actor.visible = pose >= 0 && loaded(this.actorTexture);
    if (this.actor.visible) tile(this.actorTexture, pose);

    const { prepare, expanded, dissolved, end } = blankPageTiming;
    const radius = blankPageRadius(age);
    this.wave.visible = !!page && age >= prepare && age < dissolved && radius > 0 &&
      loaded(this.waveTexture);
    this.stain.visible = !!page && age >= prepare && age < end && radius > 0;
    if (!page) return false;
    if (this.wave.visible) {
      const frame = age < expanded
        ? Math.min(3, Math.floor(4 * (age - prepare) / (expanded - prepare)))
        : age < dissolveFrame ? 4 : 5;
      tile(this.waveTexture, frame);
      // El plano XZ ya se acorta con la cámara, igual que el radio de combate.
      this.wave.position.set(page.x, 0.065, page.z);
      this.wave.scale.set(radius * cell / radiiX[frame], radius * cell / radiiY[frame], 1);
      const fade = 1 - clamp((age - dissolveFrame) / (dissolved - dissolveFrame), 0, 1);
      this.waveMaterial.opacity = fade * (low ? 0.7 : 0.9);
    }
    if (this.stain.visible) {
      this.stain.position.set(page.x, 0.055, page.z);
      this.stain.scale.set(radius, radius, 1);
      this.stainMaterial.opacity = (low ? 0.055 : 0.1) *
        (1 - clamp((age - expanded) / (end - expanded), 0, 1));
    }
    return this.actor.visible;
  }

  dispose() {
    this.wave.geometry.dispose();
    this.stain.geometry.dispose();
    this.waveTexture.dispose();
    this.actorTexture.dispose();
    this.waveMaterial.dispose();
    this.actorMaterial.dispose();
    this.stainMaterial.dispose();
  }
}
