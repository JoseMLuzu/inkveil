import { renderX, renderZ } from "./render-motion";
import * as T from "three";
import { C } from "./config";
import {
  Kind,
  attackClips,
  clipFrame,
  enemyTuning,
  dashTravel,
  puddleClip,
  puddleRadius,
  walkFps,
} from "./enemy-clips";
import type { Game } from "./model";
import type { Enemy } from "./types";
import borronWalk from "/assets/enemies/borron-walk.png?url";
import tachonWalk from "/assets/enemies/tachon-run.png?url";
import errataWalk from "/assets/enemies/errata-float.png?url";
import devoradorWalk from "/assets/enemies/devorador-crawl.png?url";
import recorteWalk from "/assets/enemies/recorte-walk.png?url";
import borronAttack from "/assets/enemy-attacks/borron-attack.png?url";
import tachonAttack from "/assets/enemy-attacks/tachon-attack.png?url";
import errataAttack from "/assets/enemy-attacks/errata-attack.png?url";
import devoradorAttack from "/assets/enemy-attacks/devorador-attack.png?url";
import recorteAttack from "/assets/enemy-attacks/recorte-area.png?url";
import projectile from "/assets/enemy-attacks/errata-projectile.png?url";
import puddle from "/assets/enemy-attacks/devorador-puddle.png?url";

// Visual scale by enemy family. Range and telegraphs are measured on the ground.
export const enemyVisualScale = [1.28, 1.27, 1.31, 1.24, 1, 1.67] as const;

const art = [
  {
    walk: borronWalk,
    attack: borronAttack,
    size: 1.8,
    feet: 0.09,
    attackSize: 1.8,
    attackFeet: 0.065,
    attackFacesRight: true,
  },
  {
    walk: tachonWalk,
    attack: tachonAttack,
    size: 2.0,
    feet: 0.12,
    attackSize: 2.05,
    attackFeet: 0.12,
    attackFacesRight: false,
  },
  {
    walk: errataWalk,
    attack: errataAttack,
    size: 1.84,
    feet: 0.04,
    attackSize: 1.84,
    attackFeet: 0.055,
    attackFacesRight: false,
  },
  {
    walk: devoradorWalk,
    attack: devoradorAttack,
    size: 2.36,
    feet: 0.19,
    attackSize: 2.36,
    attackFeet: 0.155,
    attackFacesRight: false,
  },
  undefined,
  {
    walk: recorteWalk,
    attack: recorteAttack,
    size: 2.24,
    feet: 0.105,
    attackSize: 2.49,
    attackFeet: 0.095,
    attackFacesRight: true,
  },
];

export const enemyWalkArt = (kind: number) => art[kind]?.walk;

type SpriteBatch = {
  mesh: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  atlas: T.InstancedBufferAttribute;
  texture: T.Texture;
  ready: boolean;
};

export class EnemyView {
  private readonly batches = new Map<string, SpriteBatch>();
  private readonly loader = new T.TextureLoader();
  private readonly object = new T.Object3D();
  private readonly ground = new T.Quaternion().setFromAxisAngle(
    new T.Vector3(1, 0, 0),
    -Math.PI / 2,
  );
  private readonly roll = new T.Quaternion();
  private readonly front = new T.Vector3(0, 0, 1);
  private readonly up = new T.Vector3();
  private readonly direction = new T.Vector3();
  private readonly inverse = new T.Quaternion();
  private readonly telegraphs: T.InstancedMesh<
    T.BufferGeometry,
    T.MeshBasicMaterial
  >;
  private readonly dash: T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private readonly glob: T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private readonly tint = new T.Color();

  constructor(private readonly scene: T.Scene) {
    this.telegraphs = this.mark(
      new T.RingGeometry(0.96, 1, 56),
      C.enemyCap * 2 + enemyTuning.devorador.cap,
      0.79,
    );
    this.dash = this.mark(new T.PlaneGeometry(1, 1), C.enemyCap, 0.46);
    this.glob = this.mark(
      new T.IcosahedronGeometry(1, 0),
      enemyTuning.devorador.cap,
      1,
    );
    // Preload Borrón while the menu is open. Load the other enemies when they spawn.
    this.batch(borronWalk);
    this.batch(borronAttack);
  }

  private mark(geometry: T.BufferGeometry, cap: number, opacity: number) {
    const mesh = new T.InstancedMesh(
      geometry,
      new T.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity,
        depthWrite: false,
        toneMapped: false,
      }),
      cap,
    );
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.scene.add(mesh);
    return mesh;
  }

  private batch(url: string) {
    const cached = this.batches.get(url);
    if (cached) return cached;
    const geometry = new T.PlaneGeometry(1, 1);
    const atlas = new T.InstancedBufferAttribute(
      new Float32Array(Math.max(C.enemyCap, C.shotCap) * 4),
      4,
    );
    atlas.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute("atlasPose", atlas);
    const texture = this.loader.load(
      url,
      () => {
        batch.ready = true;
      },
      undefined,
      (error) =>
        console.error("No se pudo cargar una animación de enemigo.", error),
    );
    texture.colorSpace = T.SRGBColorSpace;
    texture.magFilter = texture.minFilter = T.LinearFilter;
    texture.generateMipmaps = false;
    const material = new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.13,
      depthWrite: url !== puddle,
      toneMapped: false,
      fog: false,
    });
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec4 atlasPose;\nvarying vec2 poseColor;",
        )
        .replace(
          "#include <uv_vertex>",
          `
          #include <uv_vertex>
          float column = mod(atlasPose.x, 3.0);
          float row = floor(atlasPose.x / 3.0);
          vec2 tile = vec2(mix(vMapUv.x, 1.0 - vMapUv.x, atlasPose.y), vMapUv.y);
          tile = mix(vec2(0.5 / 512.0), vec2(1.0 - 0.5 / 512.0), tile);
          vMapUv = (tile + vec2(column, 1.0 - row)) / vec2(3.0, 2.0);
          poseColor = atlasPose.zw;
        `,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec2 poseColor;",
        )
        .replace(
          "#include <map_fragment>",
          `
          #include <map_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.7, 0.56), poseColor.x);
          diffuseColor.a *= poseColor.y;
        `,
        );
    };
    const mesh = new T.InstancedMesh(geometry, material, atlas.count);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const batch = { mesh, atlas, texture, ready: false };
    this.scene.add(mesh);
    this.batches.set(url, batch);
    return batch;
  }

  begin(camera: T.Camera) {
    for (const { mesh } of this.batches.values()) mesh.count = 0;
    this.telegraphs.count = this.dash.count = this.glob.count = 0;
    this.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    this.inverse.copy(camera.quaternion).invert();
  }

  private sprite(
    batch: SpriteBatch,
    frame: number,
    flip: boolean,
    flash = 0,
    opacity = 1,
  ) {
    const { mesh, atlas } = batch;
    const index = mesh.count++;
    this.object.updateMatrix();
    mesh.setMatrixAt(index, this.object.matrix);
    atlas.setXYZW(index, frame, Number(flip), flash, opacity);
  }

  body(e: Enemy, camera: T.Camera, low: boolean, x: number, z: number, lag: number) {
    const spec = art[e.kind];
    if (!spec) return false;
    const walk = this.batch(spec.walk);
    const attack = this.batch(spec.attack);
    const animatingAttack = !!e.attack && attack.ready;
    const batch = animatingAttack ? attack : walk;
    if (!batch.ready) return false;
    const age = e.attack?.age ?? 0;
    const frame = animatingAttack
      ? clipFrame(attackClips[e.kind]!.frames, age)
      : Math.floor(e.walk * walkFps[e.kind]) % 6;
    const size =
      (animatingAttack ? spec.attackSize : spec.size) *
      enemyVisualScale[e.kind];
    const feet = animatingAttack ? spec.attackFeet : spec.feet;
    const levitation =
      e.kind === Kind.errata
        ? 0.3 + (low ? 0 : Math.sin(e.walk * 5) * 0.065)
        : 0.035;
    // Compress around the planted feet. The rebound never moves the collider.
    const flash = e.flash > 0 ? Math.min(1, (e.flash + lag) / .16) : 0;
    const kick = low ? 0 : flash * Math.cos((1 - flash) * 5) * (animatingAttack ? .06 : .13);
    const height = size * (1 - kick);
    this.object.position
      .set(x, levitation, z)
      .addScaledVector(this.up, (0.5 - feet) * height);
    this.object.quaternion.copy(camera.quaternion);
    this.object.scale.set(size * (1 + kick * .68), height, 1);
    const flip =
      animatingAttack && spec.attackFacesRight ? e.facing < 0 : e.facing > 0;
    this.sprite(batch, frame, flip, flash * .6);
    return true;
  }

  defeats(g: Game, camera: T.Camera, time: number) {
    let remaining = 16;
    for (let i = g.feedback.cues.length - 1; i >= 0 && remaining; i--) {
      const cue = g.feedback.cues[i];
      const dead = cue.defeated;
      if (!dead) continue;
      const progress = Math.max(0, (time - cue.at) / .155);
      if (progress >= 1) continue;
      const spec = art[dead.kind];
      if (!spec) continue;
      const batch = this.batch(spec.walk);
      if (!batch.ready || batch.mesh.count >= batch.atlas.count) continue;
      const scale = spec.size * enemyVisualScale[dead.kind];
      const height = scale * (1 - progress ** 1.65);
      this.object.position.set(cue.x, .04, cue.z).addScaledVector(this.up, (.5 - spec.feet) * height);
      this.object.quaternion.copy(camera.quaternion);
      this.object.rotateZ(dead.facing * progress * .24);
      this.object.scale.set(scale * (1 + .21 * Math.sin(progress * Math.PI)), height, 1);
      this.sprite(batch, Math.floor(dead.walk * walkFps[dead.kind]) % 6,
        dead.facing > 0, .84 * (1 - progress) ** 3, .86 * (1 - progress));
      remaining--;
    }
  }

  private groundMark(
    mesh: T.InstancedMesh,
    x: number,
    z: number,
    sx: number,
    sy: number,
    color: number,
    angle = 0,
  ) {
    this.object.position.set(x, 0.15, z);
    this.object.rotation.set(-Math.PI / 2, -angle, 0, "YXZ");
    this.object.scale.set(sx, sy, 1);
    this.object.updateMatrix();
    const index = mesh.count++;
    mesh.setMatrixAt(index, this.object.matrix);
    mesh.setColorAt(index, this.tint.setHex(color));
  }

  hazards(g: Game, camera: T.Camera, blend: number) {
    for (const e of g.enemies) {
      const a = e.attack;
      if (!a || a.fired) continue;
      if (e.kind === Kind.recorte) {
        this.groundMark(
          this.telegraphs,
          a.x,
          a.z,
          enemyTuning.recorte.radius,
          enemyTuning.recorte.radius,
          0xff627b,
        );
        const progress = a.age / attackClips[e.kind]!.event;
        const r = Math.max(0.22, progress * enemyTuning.recorte.radius);
        this.groundMark(this.telegraphs, a.x, a.z, r, r, 0xa94458);
      } else if (e.kind === Kind.borron) {
        this.groundMark(
          this.telegraphs,
          a.x,
          a.z,
          enemyTuning.borron.range,
          enemyTuning.borron.range,
          0xf6a378,
        );
      } else if (e.kind === Kind.tachon) {
        const distance = dashTravel(a, g.scenario.obstacles);
        this.groundMark(
          this.dash,
          a.x + (a.dx * distance) / 2,
          a.z + (a.dz * distance) / 2,
          distance,
          2 * (e.radius + 0.45),
          0xeb6577,
          Math.atan2(a.dz, a.dx),
        );
      } else if (e.kind === Kind.devorador) {
        const r = enemyTuning.devorador.radius;
        this.groundMark(this.telegraphs, a.targetX, a.targetZ, r, r, 0xe0bc73);
      }
    }
    for (const zone of g.inkHazards) {
      const age = g.time - zone.lands;
      if (age < 0) {
        const t = T.MathUtils.clamp(
          1 + age / enemyTuning.devorador.flight,
          0,
          1,
        );
        this.object.position.set(
          T.MathUtils.lerp(zone.fromX, zone.x, t),
          0.45 + 1.65 * Math.sin(Math.PI * t),
          T.MathUtils.lerp(zone.fromZ, zone.z, t),
        );
        this.object.quaternion.identity();
        this.object.scale.set(0.27, 0.24, 0.27);
        this.object.updateMatrix();
        this.glob.setMatrixAt(this.glob.count, this.object.matrix);
        this.glob.setColorAt(this.glob.count++, this.tint.setHex(0xa8ac67));
        const r = enemyTuning.devorador.radius;
        this.groundMark(this.telegraphs, zone.x, zone.z, r, r, 0xe0bc73);
        continue;
      }
      const radius = puddleRadius(age);
      if (radius <= 0) continue;
      const batch = this.batch(puddle);
      if (batch.ready) {
        const frame = clipFrame(puddleClip.frames, age);
        const coverage = [0.29, 0.76, 0.9, 0.92, 0.76, 0.44][frame];
        this.object.position.set(zone.x, 0.13, zone.z);
        this.object.quaternion.copy(this.ground);
        this.object.scale.setScalar((2 * radius) / coverage);
        this.sprite(batch, frame, false, 0, 0.91);
      }
      this.groundMark(
        this.telegraphs,
        zone.x,
        zone.z,
        radius,
        radius,
        0xc9b971,
      );
    }
    for (const shot of g.shots) {
      if (shot.style !== "errata") continue;
      const batch = this.batch(projectile);
      if (!batch.ready) continue;
      this.direction.set(shot.vx, 0, shot.vz).applyQuaternion(this.inverse);
      this.roll.setFromAxisAngle(
        this.front,
        Math.atan2(this.direction.y, this.direction.x),
      );
      this.object.position.set(renderX(shot, blend), 0.72, renderZ(shot, blend));
      this.object.quaternion.copy(camera.quaternion).multiply(this.roll);
      this.object.scale.set(1.68, 1.42, 1);
      this.sprite(batch, Math.floor((shot.age ?? 0) * 10) % 6, false);
    }
  }

  projectileReady() {
    return this.batch(projectile).ready;
  }

  commit() {
    for (const { mesh, atlas } of this.batches.values()) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.needsUpdate = atlas.needsUpdate = true;
    }
    for (const mesh of [this.telegraphs, this.dash, this.glob]) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    for (const { mesh, texture } of this.batches.values()) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      texture.dispose();
    }
    for (const mesh of [this.telegraphs, this.dash, this.glob]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
