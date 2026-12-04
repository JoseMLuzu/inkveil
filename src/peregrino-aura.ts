import * as T from "three";
import { clamp } from "./config";
import type { Facing } from "./peregrino-animation";

const aura = {
  dropCap: 10,
  stainCap: 14,
  echoCap: 3,
  formTime: 0.25,
  fallTime: 0.58,
  riseTime: 0.78,
  stainLife: 2,
  echoLife: 0.32,
  echoEvery: 0.12,
};

function inkTexture(shape: "drop" | "stain") {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#2b2231";
  ctx.beginPath();
  if (shape === "drop") {
    ctx.moveTo(31, 4);
    ctx.bezierCurveTo(38, 21, 54, 37, 49, 47);
    ctx.bezierCurveTo(44, 67, 9, 63, 12, 45);
    ctx.bezierCurveTo(13, 36, 24, 21, 31, 4);
  } else {
    ctx.moveTo(3, 36);
    ctx.bezierCurveTo(5, 21, 33, 31, 40, 20);
    ctx.bezierCurveTo(50, 9, 69, 31, 56, 40);
    ctx.bezierCurveTo(48, 48, 21, 54, 3, 36);
  }
  ctx.fill();
  if (shape === "drop") {
    ctx.fillStyle = "#b0a398";
    ctx.beginPath();
    ctx.ellipse(23, 43, 3, 5, 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

const brim = {
  down: [0.242, 0.645],
  up: [0.224, 0.666],
  left: [0.257, 0.675],
  right: [0.257, 0.675],
} as const;

type Origin = { x: number; y: number; z: number };
type Drop = {
  mesh: T.Sprite;
  born: number;
  side: number;
  origin: Origin;
  size: number;
  returns: boolean;
};
type Stain = {
  mesh: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  born: number;
};
type Echo = { mesh: T.Sprite; tile: { value: T.Vector4 }; born: number };

export class PeregrinoAura {
  readonly root = new T.Group();
  private readonly dropInk = inkTexture("drop");
  private readonly stainInk = inkTexture("stain");
  private readonly stainPlane = new T.PlaneGeometry(1, 1);
  private readonly dropAnchor: Origin = { x: 0, y: 0, z: 0 };
  private readonly world = new T.Vector3();
  private readonly drops: Drop[];
  private readonly stains: Stain[];
  private readonly echoes: Echo[];
  private nextDrop = 0.16;
  private nextEcho = 0;
  private dropIndex = 0;
  private reduced = false;

  constructor(private readonly cameraUpY: number) {
    this.drops = Array.from({ length: aura.dropCap }, () => {
      const mesh = new T.Sprite(
        new T.SpriteMaterial({
          map: this.dropInk,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      return {
        mesh,
        born: 0,
        side: 1,
        origin: { x: 0, y: 0, z: 0 },
        size: 0,
        returns: false,
      };
    });
    this.stains = Array.from({ length: aura.stainCap }, () => {
      const mesh = new T.Mesh(
        this.stainPlane,
        new T.MeshBasicMaterial({
          map: this.stainInk,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      return { mesh, born: 0 };
    });
    this.echoes = Array.from({ length: aura.echoCap }, () => {
      const tile = { value: new T.Vector4() };
      const material = new T.SpriteMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      });
      material.onBeforeCompile = (shader) => {
        shader.uniforms.echoTile = tile;
        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            "#include <common>\nvarying vec2 echoUv;",
          )
          .replace(
            "#include <uv_vertex>",
            "#include <uv_vertex>\nechoUv = uv;",
          );
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            "#include <common>\nuniform vec4 echoTile;\nvarying vec2 echoUv;",
          )
          .replace(
            "#include <map_fragment>",
            `
            float ink = texture2D(map, echoTile.xy + echoUv * echoTile.zw).a;
            diffuseColor = vec4(0.034, 0.022, 0.045,
              diffuseColor.a * ink * (1.0 - smoothstep(0.44, 0.54, echoUv.y)));
          `,
          );
      };
      const mesh = new T.Sprite(material);
      mesh.renderOrder = -0.5;
      return { mesh, tile, born: 0 };
    });
    for (const { mesh } of [...this.drops, ...this.stains, ...this.echoes]) {
      mesh.visible = false;
      this.root.add(mesh);
    }
  }

  reset(time = 0) {
    this.nextDrop = time + 0.16;
    this.nextEcho = time;
    this.dropIndex = 0;
    for (const items of [this.drops, this.stains, this.echoes])
      for (const { mesh } of items) mesh.visible = false;
  }

  private anchor(body: T.Sprite, facing: Facing, side: number, target: Origin) {
    const [width, height] = brim[facing];
    const x = width * side * body.scale.x;
    const y = (height - body.center.y) * body.scale.y;
    const angle = body.material.rotation;
    const sin = Math.sin(angle),
      cos = Math.cos(angle);
    target.x = this.world.x + x * cos - y * sin;
    target.y = body.position.y + (y * cos + x * sin) / this.cameraUpY;
    target.z = this.world.z;
  }

  draw(
    time: number,
    reduced: boolean,
    moving: boolean,
    body: T.Sprite,
    facing: Facing,
  ) {
    this.world.copy(this.root.parent!.position);
    const { x, z } = this.world;
    if (reduced !== this.reduced) {
      this.reduced = reduced;
      if (reduced) {
        for (const d of this.drops) if (d.returns) d.mesh.visible = false;
        for (const e of this.echoes) e.mesh.visible = false;
        this.nextDrop = time + 1.75;
      } else {
        this.nextDrop = time + 0.3;
      }
    }

    if (time >= this.nextDrop) {
      const d = this.drops.find(({ mesh }) => !mesh.visible);
      if (d) {
        const index = ++this.dropIndex;
        d.born = time;
        d.side = index % 2 ? 1 : -1;
        d.returns = !reduced && index % 3 === 0;
        d.size = 0.095 + (index % 4) * 0.01;
        d.mesh.visible = true;
      }
      this.nextDrop =
        time + (reduced ? 1.85 : 0.64 + (this.dropIndex % 5) * 0.045);
    }

    for (const d of this.drops) {
      if (!d.mesh.visible) continue;
      const age = time - d.born;
      const fall = clamp((age - aura.formTime) / aura.fallTime, 0, 1);
      if (age <= aura.formTime) this.anchor(body, facing, d.side, d.origin);
      // La tercera gota se queda suspendida y regresa al ala que tenga cerca.
      const turnsAt = 0.79;
      const floor = 0.052;
      const descend = Math.min(fall, d.returns ? turnsAt : 1);
      const fallX = d.origin.x + d.side * 0.13 * descend;
      const fallY = T.MathUtils.lerp(d.origin.y, floor, descend ** 2);
      const rise = d.returns
        ? Math.max(
            0,
            (age - aura.formTime - aura.fallTime * turnsAt) / aura.riseTime,
          )
        : 0;
      if (rise >= 1 || (!d.returns && fall >= 1)) {
        if (!d.returns) this.leaveStain(time, fallX, d.origin.z, d.size);
        d.mesh.visible = false;
        continue;
      }
      this.anchor(body, facing, d.side, this.dropAnchor);
      const ease = rise * rise * (3 - 2 * rise);
      const curve = Math.sin(rise * Math.PI) * d.side * 0.22;
      d.mesh.position.set(
        T.MathUtils.lerp(fallX, this.dropAnchor.x, ease) + curve - x,
        T.MathUtils.lerp(fallY, this.dropAnchor.y, ease),
        T.MathUtils.lerp(d.origin.z, this.dropAnchor.z, ease) - z,
      );
      const size = d.size * (0.25 + 0.75 * clamp(age / aura.formTime, 0, 1));
      d.mesh.scale.set(size, size * (1.25 + descend * 0.5), 1);
      d.mesh.material.rotation = Math.PI * Math.min(1, rise * 6);
      d.mesh.material.opacity = (reduced ? 0.65 : 0.92) * (1 - ease * 0.65);
    }

    for (const s of this.stains) {
      if (!s.mesh.visible) continue;
      const age = (time - s.born) / aura.stainLife;
      s.mesh.visible = age < 1;
      s.mesh.material.opacity = 0.45 * Math.max(0, 1 - age);
      s.mesh.position.set(s.mesh.userData.x - x, 0.056, s.mesh.userData.z - z);
    }

    const map = body.material.map;
    if (!reduced && moving && map && time >= this.nextEcho) {
      const e = this.echoes.find(({ mesh }) => !mesh.visible);
      if (e) {
        e.born = time;
        e.mesh.material.map = map;
        e.mesh.material.rotation = body.material.rotation;
        e.tile.value.set(
          map.offset.x,
          map.offset.y,
          map.repeat.x,
          map.repeat.y,
        );
        e.mesh.userData.x = x;
        e.mesh.userData.z = z;
        e.mesh.position.y = body.position.y;
        e.mesh.scale.copy(body.scale);
        e.mesh.center.copy(body.center);
        e.mesh.visible = true;
      }
      this.nextEcho = time + aura.echoEvery;
    }
    for (const e of this.echoes) {
      if (!e.mesh.visible) continue;
      const age = (time - e.born) / aura.echoLife;
      e.mesh.visible = age < 1;
      e.mesh.material.opacity = 0.17 * Math.max(0, 1 - age);
      e.mesh.position.x = e.mesh.userData.x - x;
      e.mesh.position.z = e.mesh.userData.z - z;
    }
  }

  private leaveStain(time: number, x: number, z: number, size: number) {
    const s = this.stains.find(({ mesh }) => !mesh.visible);
    if (!s) return;
    s.born = time;
    s.mesh.userData.x = x;
    s.mesh.userData.z = z;
    s.mesh.scale.set(size * 2.6, size * 1.9, 1);
    s.mesh.visible = true;
  }

  dispose() {
    for (const items of [this.drops, this.stains, this.echoes])
      for (const { mesh } of items) mesh.material.dispose();
    this.dropInk.dispose();
    this.stainInk.dispose();
    this.stainPlane.dispose();
    this.root.removeFromParent();
  }
}
