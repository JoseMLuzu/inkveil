import * as T from "three";
import { C, clamp } from "./config";
import { preloadImage } from "./image-preload";
import deskArt from "/assets/menu/mesa-del-archivo.jpg?url";
import { bindingMaterial } from "./archive-binding";
import illustration from "/assets/arena/archivo-olvidado-ilustrado.jpg?url";
import {
  archiveCanvas,
  archiveRandom,
  archiveTexture,
  bossStroke,
  crossedInk,
} from "./archive-paper";
import { TheaterView } from "./theater-view";
import { GardenView } from "./garden-view";
import { archivePageWidth, type ScenarioId } from "./archive-layout";
import {
  makeArchiveRelief,
  parchmentMaterial,
} from "./archive-depth";
import { ArchiveDetails } from "./archive-details";
import {
  archiveAge,
  archiveBrush,
  archiveLift,
  archiveSites,
  archiveSketches,
  memoryVisibility,
} from "./archive-stage";

export const archivePalette = {
  night: 0x242025,
  dawn: 0x9d7a68,
  moon: 0xe3d2bd,
  morning: 0xffddad,
  sky: 0xc8b8af,
  earth: 0x5b4b53,
  xp: 0xa8ecc9,
} as const;

function stagePlane(
  root: T.Group,
  material: T.Material,
  width: number,
  depth: number,
  y: number,
) {
  const mesh = new T.Mesh(new T.PlaneGeometry(width, depth), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  root.add(mesh);
  return mesh;
}

function letters(text: string, width: number, size: number) {
  const ctx = archiveCanvas(width, 96);
  ctx.font = `italic bold ${size}px Georgia`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#eccda251";
  ctx.fillStyle = "#51303f";
  ctx.strokeText(text, width / 2, 48);
  ctx.fillText(text, width / 2, 48);
  return archiveTexture(ctx);
}

const memories = [...archiveSites, ...archiveSketches];

const passUV = `
  varying vec2 pageUv;
  void main() {
    pageUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export class ArchiveView {
  private readonly stage = new T.Group();
  private readonly root = new T.Group();
  private readonly theater = new TheaterView();
  private readonly garden = new GardenView();
  private readonly paper = new T.Texture();
  private readonly desk = new T.Texture();
  async prepare(scenario: ScenarioId = "archivo_olvidado") {
    if (scenario === "teatro_marionetas") await this.theater.prepare();
    if (scenario === "jardin_de_tinta") await this.garden.prepare();
    if (this.paper.image) return;
    const [paper, desk] = await Promise.all([preloadImage(illustration), preloadImage(deskArt)]);
    this.desk.image = desk;
    this.desk.needsUpdate = true;
    this.paper.image = paper;
    this.paper.needsUpdate = true;
  }
  private readonly parchment = parchmentMaterial(this.paper);
  private readonly surface = makeArchiveRelief();
  private readonly details = new ArchiveDetails(this.root);
  private readonly paperNight = new T.Color(0xe3ddd8);
  private readonly paperDawn = new T.Color(0xffeee1);
  private readonly brushTexture = bossStroke();
  private readonly motion = new T.Object3D();
  private readonly drift = Array.from({ length: 66 }, (_, i) => {
    const random = archiveRandom(861491 + i * 5479);
    return {
      x: (random() - 0.5) * 44,
      z: (random() - 0.5) * 44,
      phase: random(),
      size: 0.035 + random() * 0.045,
      speed: 0.1 + random() * 0.2,
    };
  });
  private readonly folds = this.particles(
    new T.PlaneGeometry(1, 0.65),
    0xe4d1ad,
  );
  private readonly droplets = this.particles(
    new T.OctahedronGeometry(1),
    0x514250,
  );
  private readonly edge = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      age: { value: 0 },
    },
    vertexShader: passUV,
    fragmentShader: `
      uniform float age;
      varying vec2 pageUv;
      void main() {
        vec2 rims = min(pageUv, 1.0 - pageUv);
        float distance = min(rims.x, rims.y);
        float axis = rims.x < rims.y ? pageUv.y : pageUv.x;
        float broken = sin(axis * 73.0) * 0.008 + sin(axis * 213.0) * 0.003;
        float reach = 0.04 + broken + age * (0.045 + 0.028 * sin(axis * 29.0 + 0.7));
        float wash = (1.0 - smoothstep(reach - 0.024, reach + 0.035, distance));
        float alpha = wash * age * 0.46 * smoothstep(0., .035, distance);
        gl_FragColor = vec4(0.029, 0.019, 0.032, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  private readonly ink = new T.MeshBasicMaterial({
    map: crossedInk(),
    transparent: true,
    depthWrite: false,
  });
  private readonly bossMaterial = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      stroke: { value: this.brushTexture },
      reveal: { value: 0 },
      fade: { value: 0 },
    },
    vertexShader: passUV,
    fragmentShader: `
      uniform sampler2D stroke;
      uniform float reveal;
      uniform float fade;
      varying vec2 pageUv;
      void main() {
        vec4 brush = texture2D(stroke, pageUv);
        float edge = 1.0 - smoothstep(reveal - 0.028, reveal + 0.009, pageUv.x);
        gl_FragColor = vec4(brush.rgb, brush.a * edge * fade);
        #include <colorspace_fragment>
      }
    `,
  });
  private readonly stroke: T.Mesh;
  private readonly memories = memories.map((site) => {
    const material = new T.MeshBasicMaterial({
      map: letters(site.text, 640, 42),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const mesh = stagePlane(this.root, material, 6.3, 0.95, 0.06);
    mesh.renderOrder = -3;
    mesh.position.set(site.x, 0.06, site.z + ("tilt" in site ? 2.3 : 0));
    return mesh;
  });
  private readonly glyphs: T.Sprite[] = [];

  constructor(scene: T.Scene) {
    this.paper.colorSpace = T.SRGBColorSpace;
    this.paper.anisotropy = 8;
    const binding = new T.Mesh(new T.PlaneGeometry(), bindingMaterial(this.desk, this.paper));
    binding.frustumCulled = false;
    binding.renderOrder = -11;
    this.stage.add(binding, this.root, this.garden.root, this.theater.root);
    const paper = new T.Mesh(this.surface, this.parchment);
    const border = new T.Mesh(this.surface, this.edge);
    const scratches = new T.Mesh(this.surface, this.ink);
    paper.position.y = 0.01;
    // The relief is part of the illustration. Targets remain visible above it.
    paper.renderOrder = -10;
    border.renderOrder = -4;
    scratches.renderOrder = -3;
    border.position.y = 0.017;
    scratches.position.y = 0.024;
    this.root.add(paper, border, scratches);
    this.stroke = stagePlane(
      this.stage,
      this.bossMaterial,
      archivePageWidth - 1,
      5.6,
      0.033,
    );
    this.stroke.position.z = -0.65;
    this.stroke.visible = false;
    for (const glyph of ["A", "r", "∴", "L", "a", "✧"]) {
      const material = new T.SpriteMaterial({
        map: letters(glyph, 96, 60),
        transparent: true,
        depthWrite: false,
      });
      for (let i = 0; i < 2; i++) {
        const sprite = new T.Sprite(material);
        sprite.visible = false;
        this.glyphs.push(sprite);
        this.root.add(sprite);
      }
    }
    scene.add(this.stage);
  }

  private particles(geometry: T.BufferGeometry, color: number) {
    const mesh = new T.InstancedMesh(
      geometry,
      new T.MeshBasicMaterial({
        color,
        transparent: true,
        side: T.DoubleSide,
        depthWrite: false,
        opacity: 0.52,
      }),
      this.drift.length,
    );
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.root.add(mesh);
    return mesh;
  }

  draw(
    time: number,
    { x, z }: { x: number; z: number },
    bossEnteredAt: number | undefined,
    low: boolean,
    scenario: ScenarioId,
  ) {
    const age = archiveAge(time);
    const lift = archiveLift(time);
    const brush = archiveBrush(time, bossEnteredAt);
    const dawn = clamp((time - (C.duration - 40)) / 40, 0, 1);
    const light = this.parchment.uniforms;
    light.tint.value.copy(this.paperNight).lerp(this.paperDawn, dawn);
    light.dawn.value = dawn;
    light.time.value = time;
    light.reader.value.set(x, z);
    light.quality.value = low ? 0 : 1;
    this.edge.visible = age > 0;
    this.edge.uniforms.age.value = age;
    this.ink.opacity = age * 0.75;
    this.ink.visible = age > 0;
    this.stroke.visible = scenario !== "teatro_marionetas" && brush.reveal > 0 && brush.opacity > 0;
    this.bossMaterial.uniforms.reveal.value = brush.reveal;
    this.bossMaterial.uniforms.fade.value = brush.opacity;
    this.root.visible = scenario === "archivo_olvidado";
    this.garden.root.visible = scenario === "jardin_de_tinta";
    this.theater.root.visible = scenario === "teatro_marionetas";
    if (this.theater.root.visible) {
      this.theater.draw(time, low);
      return;
    }
    if (this.garden.root.visible) {
      this.garden.draw(time, x, z, low, age, dawn);
      return;
    }
    for (const [i, site] of memories.entries()) {
      const label = this.memories[i];
      const blink = low ? .8 : .79 + .13 * Math.sin(time * 1.45 + i * 2.6);
      label.material.opacity =
        memoryVisibility(x, z, site) * blink * (1 - 0.45 * lift);
      label.visible = label.material.opacity > 0.01;
    }

    this.folds.count = this.droplets.count = 0;
    const limit = time < 3 ? 0 : low ? 12 : 42 + Math.floor(age * 24);
    for (let i = 0; i < limit; i++) {
      const mote = this.drift[i];
      const dark = i % 3 === 0;
      const rise = (time * mote.speed + mote.phase) % 1;
      const drift = Math.sin(time * 0.43 + i * 2.1);
      const mesh = dark ? this.droplets : this.folds;
      const fade = Math.sin(rise * Math.PI);
      this.motion.position.set(
        mote.x + drift * 1.3,
        0.38 + rise * (dark ? 2.8 : 1.95),
        mote.z + drift * 0.65,
      );
      this.motion.rotation.set(time * 0.74 + i, i * 5, drift);
      this.motion.scale.set(
        mote.size * fade,
        mote.size * fade * (dark ? 1.5 : 1),
        mote.size * fade,
      );
      this.motion.updateMatrix();
      mesh.setMatrixAt(mesh.count++, this.motion.matrix);
    }
    this.folds.instanceMatrix.needsUpdate =
      this.droplets.instanceMatrix.needsUpdate = true;
    for (const [i, glyph] of this.glyphs.entries()) {
      glyph.visible =
        i < (low ? 4 : this.glyphs.length) && lift > 0 && time < C.bossAt + 5;
      if (!glyph.visible) continue;
      const origin = archiveSites[i % archiveSites.length];
      const phase = (time * 0.23 + i * 0.41) % 1;
      const scale = 0.64 * Math.sin(phase * Math.PI);
      glyph.position.set(
        origin.x + Math.cos(i * 19 + phase) * 2,
        phase * 3.4 + 0.15,
        origin.z + Math.sin(i * 13 + phase) * 2.9,
      );
      glyph.scale.setScalar(scale);
      glyph.material.opacity =
        lift * 0.72 * (1 - Math.max(0, time - C.bossAt) / 5);
    }
    this.details.draw(time, x, z, low);
  }

  dispose() {
    const materials = new Set<T.Material>();
    const geometries = new Set<T.BufferGeometry>();
    const textures = new Set<T.Texture>([this.garden.texture, this.desk, this.paper, this.brushTexture, this.parchment.uniforms.engraving.value]);
    this.stage.traverse((object) => {
      if (object instanceof T.Sprite) materials.add(object.material);
      if (!(object instanceof T.Mesh)) return;
      geometries.add(object.geometry);
      const meshMaterials: T.Material | T.Material[] = object.material;
      for (const material of Array.isArray(meshMaterials)
        ? meshMaterials
        : [meshMaterials]) {
        materials.add(material);
      }
      if (object instanceof T.InstancedMesh) object.dispose();
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) {
      if ("map" in material && material.map instanceof T.Texture)
        textures.add(material.map);
      material.dispose();
    }
    for (const texture of textures) texture.dispose();
    this.stage.removeFromParent();
  }
}
