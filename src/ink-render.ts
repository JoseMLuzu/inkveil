import { passiveValue } from "./passive-config";
import * as T from "three";
import { paintLength, type PaintStrip } from "./ink-status";
import { castFrame, type InkImpact } from "./ink-combat";
import {
  CELL_COLUMNS,
  CELL_ROWS,
  INK_FRAMES,
  INK_VFX_DURATION,
  INK_VFX_FPS,
  castWeaponIds,
  inkWeapons,
  kusarigama,
} from "./ink-config";
import {
  sickleBladeOut,
  sickleBladeSide,
} from "./kusarigama";
import { renderX, renderZ, type RenderMotion } from "./render-motion";
import {
  angleDifference,
  idlePistolAim,
  pistolBarrels,
  pistolCompanionSlots,
  pistolMuzzle,
  PISTOL_HEIGHT,
  PISTOL_SHIFT_TIME,
} from "./pistol-pose";
import type { Game } from "./model";
import {
  evolvedSickleBlades,
  evolvedWeaponSheets,
  heldWeaponOrder,
  weaponEvolutionArt,
  weaponSheets,
} from "./weapon-art";
import slash from "/assets/vfx/katana-corte.png?url";
import stroke from "/assets/vfx/brocha-brochazo.png?url";
import stamp from "/assets/vfx/sello-impresion.png?url";
import splash from "/assets/vfx/tintero-salpicadura.png?url";
import bullets from "/assets/vfx/pistolas-yin-yang.png?url";
import sickleCut from "/assets/vfx/kusarigama-cut.png?url";
import arrowHit from "/assets/vfx/arrow-hit.png?url";
import discHit from "/assets/vfx/disc-hit.png?url";
import { rangedImpactFrame, rangedImpactTuning } from "./ranged-ink-impact";

const effects = {
  katana: slash,
  brush: stroke,
  seal: stamp,
  inkwell: splash,
  pistols: bullets,
  kusarigama: sickleCut,
};

// Rotations from the six existing poses apply to the artwork for each level.
const levelPoseRoll = {
  katana: [-0.24, 1.22, 0.68, -1.34, -0.36, -0.22],
  brush: [0, 0.28, 0, -0.42, -0.23, 0],
  inkwell: [0, -0.14, 0.03, -0.18, -0.02, 0.03],
  seal: [0, 0, 0, 0, 0, 0],
} as const;
const heldInkSize = 1.76;

interface Sheet {
  texture: T.Texture;
  ready: boolean;
}
interface Quad {
  mesh: T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  frame: number;
  region: "full" | "black" | "white";
  flipY: boolean;
  cell: number;
}

export function atlasBounds(
  frame: number,
  region: Quad["region"] = "full",
  cell = 512,
) {
  const column = frame % CELL_COLUMNS;
  const row = Math.floor(frame / CELL_COLUMNS);
  const half = region !== "full";
  // A half-texel margin keeps linear filtering from blending neighboring cells.
  const padX = 0.5 / (cell * CELL_COLUMNS);
  const padY = 0.5 / (cell * CELL_ROWS);
  return {
    left: column / CELL_COLUMNS + padX,
    right: (column + 1) / CELL_COLUMNS - padX,
    top: 1 - row / CELL_ROWS - (region === "white" ? 0.25 : 0) - padY,
    bottom:
      1 - row / CELL_ROWS - (half && region === "black" ? 0.25 : 0.5) + padY,
  };
}

export class InkView {
  private readonly group = new T.Group();
  private readonly sheets = new Map<string, Sheet>();
  private readonly quads: Quad[] = [];
  private readonly loader = new T.TextureLoader();
  private used = 0;
  private readonly spin = new T.Quaternion();
  private readonly normal = new T.Vector3(0, 0, 1);
  private readonly velocity = new T.Vector3();
  private readonly inverseCamera = new T.Quaternion();
  private readonly offset = new T.Vector3();
  private readonly statusPose = new T.Object3D();
  private readonly statusColor = new T.Color();
  private readonly marks: T.InstancedMesh;
  private readonly drops: T.InstancedMesh;
  private readonly chainLinks: T.InstancedMesh;
  private readonly sickleTrailGeometry = new T.RingGeometry(
    0.959,
    1.041,
    18,
    1,
    0,
    0.41,
  );
  private readonly sickleTrailMaterial = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 strip;
      void main() {
        strip = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 strip;
      void main() {
        float tail = 1.0 - smoothstep(0.02, 0.41, atan(strip.y, strip.x));
        float body = 1.0 - smoothstep(0.009, 0.04, abs(length(strip) - 1.0));
        float edge = smoothstep(0.003, 0.027, length(strip) - 1.0);
        gl_FragColor = vec4(mix(vec3(0.14, 0.10, 0.13), vec3(0.9, 0.78, 0.62), edge), tail * body * 0.57);
      }
    `,
  });
  private readonly sickleTrails = Array.from(
    { length: 2 },
    () => new T.Mesh(this.sickleTrailGeometry, this.sickleTrailMaterial),
  );
  private readonly muzzleGeometry = new T.RingGeometry(0.24, 1, 6);
  private lastTime = 0;
  private lastX = 0;
  private lastZ = 0;
  private lagX = 0;
  private lagZ = 0;
  private readonly muzzleFlares: T.Mesh<T.RingGeometry, T.MeshBasicMaterial>[] =
    [];

  private screenAngle(angle: number) {
    this.velocity
      .set(Math.cos(angle), 0, Math.sin(angle))
      .applyQuaternion(this.inverseCamera);
    return Math.atan2(this.velocity.y, this.velocity.x);
  }

  private faceCamera(mesh: T.Object3D, camera: T.Camera, roll: number) {
    this.spin.setFromAxisAngle(this.normal, roll);
    mesh.quaternion.copy(camera.quaternion).multiply(this.spin);
  }

  constructor(scene: T.Scene) {
    scene.add(this.group);
    this.marks = this.statusMesh(new T.RingGeometry(0.93, 1, 32), 96, 0.7);
    this.drops = this.statusMesh(new T.OctahedronGeometry(1), 256, 0.86);
    this.chainLinks = this.statusMesh(new T.RingGeometry(0.51, 1, 9), 80, 0.96);
    for (const trail of this.sickleTrails) {
      trail.visible = false;
      this.group.add(trail);
    }
    for (let i = 0; i < 2; i++) {
      const mesh = new T.Mesh(
        this.muzzleGeometry,
        new T.MeshBasicMaterial({
          color: i ? 0xfff2dc : 0xc8bbeb,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      mesh.visible = false;
      this.muzzleFlares.push(mesh);
      this.group.add(mesh);
    }
  }

  private sheet(url: string) {
    const cached = this.sheets.get(url);
    if (cached) return cached;
    const sheet: Sheet = {
      ready: false,
      texture: this.loader.load(
        url,
        () => {
          sheet.ready = true;
        },
        undefined,
        (error) => console.error("No se pudo cargar una hoja de tinta.", error),
      ),
    };
    sheet.texture.colorSpace = T.SRGBColorSpace;
    sheet.texture.magFilter = T.LinearFilter;
    sheet.texture.minFilter = T.LinearFilter;
    sheet.texture.generateMipmaps = false;
    this.sheets.set(url, sheet);
    return sheet;
  }

  private quad(
    url: string,
    frame: number,
    region: Quad["region"] = "full",
    flipY = false,
    cell = 512,
  ) {
    const sheet = this.sheet(url);
    if (!sheet.ready) return;
    let quad = this.quads[this.used++];
    if (!quad) {
      const mesh = new T.Mesh(
        new T.PlaneGeometry(1, 1),
        new T.MeshBasicMaterial({
          map: sheet.texture,
          transparent: true,
          alphaTest: 0.012,
          depthWrite: false,
          toneMapped: false,
          fog: false,
        }),
      );
      quad = { mesh, frame: -1, region: "full", flipY: false, cell };
      this.quads.push(quad);
      this.group.add(mesh);
    }
    const mesh = quad.mesh;
    mesh.visible = true;
    mesh.material.map = sheet.texture;
    mesh.material.opacity = 1;
    mesh.renderOrder = 0;
    if (
      quad.frame !== frame ||
      quad.region !== region ||
      quad.flipY !== flipY ||
      quad.cell !== cell
    ) {
      const { left, right, top, bottom } = atlasBounds(frame, region, cell);
      const uv = mesh.geometry.attributes.uv;
      uv.setXY(0, left, flipY ? bottom : top);
      uv.setXY(1, right, flipY ? bottom : top);
      uv.setXY(2, left, flipY ? top : bottom);
      uv.setXY(3, right, flipY ? top : bottom);
      uv.needsUpdate = true;
      quad.frame = frame;
      quad.region = region;
      quad.flipY = flipY;
      quad.cell = cell;
    }
    return mesh;
  }

  private statusMesh(geometry: T.BufferGeometry, cap: number, opacity: number) {
    const mesh = new T.InstancedMesh(
      geometry,
      new T.MeshBasicMaterial({
        color: 0xffffff,
        opacity,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
      cap,
    );
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.group.add(mesh);
    return mesh;
  }

  private statusInstance(
    mesh: T.InstancedMesh,
    x: number,
    y: number,
    z: number,
    size: number,
    color: number,
    ring: boolean,
  ) {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    const pose = this.statusPose;
    pose.position.set(x, y, z);
    pose.rotation.set(ring ? -Math.PI / 2 : 0, 0, 0);
    pose.scale.set(size, ring ? size : size * 1.5, size);
    pose.updateMatrix();
    const i = mesh.count++;
    mesh.setMatrixAt(i, pose.matrix);
    mesh.setColorAt(i, this.statusColor.setHex(color));
  }

  private indicators(g: Game, low: boolean, blend: number) {
    this.marks.count = this.drops.count = 0;
    const seal = g.inkCasts.seal;
    if (seal && seal.targetId >= 0 && seal.event < seal.events.length) {
      const r = inkWeapons.seal.levels[seal.level].radius * seal.rangeScale;
      this.statusInstance(
        this.marks,
        seal.targetX,
        0.14,
        seal.targetZ,
        r,
        0xffbe71,
        true,
      );
    }
    for (const enemy of g.enemies) {
      const state = enemy.ink;
      if (!state) continue;
      if ((state.condemnedUntil ?? 0) > g.time)
        this.statusInstance(
          this.marks,
          renderX(enemy, blend),
          0.16,
          renderZ(enemy, blend),
          enemy.radius + 0.24,
          0xe9aa55,
          true,
        );
      if (state.bleed) {
        const count = low ? 1 : state.bleed.stacks;
        for (let i = 0; i < count; i++) {
          const phase = (g.time * 1.9 + enemy.id * 0.6 + i * 0.24) % 1;
          const drift = Math.sin(enemy.id + i * 4) * enemy.radius * 0.72;
          this.statusInstance(
            this.drops,
            renderX(enemy, blend) + drift,
            0.23 + phase * 0.8,
            renderZ(enemy, blend) + 0.12,
            0.073,
            0xc27d87,
            false,
          );
        }
      }
      if (state.infection) {
        const dot = (i: number) => {
          const angle = g.time * 5 + enemy.id + i * Math.PI;
          const offset = enemy.radius * 0.72;
          this.statusInstance(
            this.drops,
            renderX(enemy, blend) + Math.cos(angle) * offset,
            0.72 + Math.sin(angle * 1.2) * 0.24,
            renderZ(enemy, blend) + Math.sin(angle) * offset,
            0.1,
            0xc3d291,
            false,
          );
        };
        dot(0);
        if (!low) dot(1);
      }
    }
    if (!low)
      for (const link of g.inkLinks) {
        for (let i = 0; i < 3; i++) {
          const t = (g.time - link.starts) / 0.25 - i * 0.13;
          if (t < 0 || t > 1) continue;
          this.statusInstance(
            this.drops,
            T.MathUtils.lerp(link.fromX, link.x, t),
            0.42 + Math.sin(t * Math.PI) * 0.95,
            T.MathUtils.lerp(link.fromZ, link.z, t),
            0.13 - i * 0.026,
            i === 0 ? 0xe2e3b0 : 0xa6b17b,
            false,
          );
        }
      }
    for (const mesh of [this.marks, this.drops]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  private drawPaint(strip: PaintStrip, time: number, low: boolean) {
    const age = time - strip.starts;
    const length = paintLength(strip, time);
    if (length < 0.02) return;
    const frame = Math.min(4, 2 + Math.floor(age * INK_VFX_FPS));
    const mesh = this.quad(effects.brush, frame);
    if (!mesh) return;
    mesh.position.set(
      strip.x + (Math.cos(strip.angle) * length) / 2,
      0.105,
      strip.z + (Math.sin(strip.angle) * length) / 2,
    );
    mesh.rotation.set(-Math.PI / 2, -strip.angle, 0, "YXZ");
    mesh.scale.set(length * 1.09, strip.width * 1.29, 1);
    mesh.material.opacity =
      Math.min(1, (strip.ends - time) / 0.56) *
      (0.96 - 0.28 * T.MathUtils.smoothstep(age, 0.25, 1.6)) *
      (strip.fusionPaint && !low ? 0.63 : 1);
  }

  private ground(
    impact: InkImpact,
    time: number,
    low: boolean,
    camera: T.Camera,
    visualTime: number,
  ) {
    const age = time - impact.starts;
    if (impact.weapon === "kusarigama") {
      const cutAge = Math.max(0, visualTime - impact.starts);
      const cursor = cutAge / kusarigama.cutFrameTime;
      const frame = Math.floor(cursor);
      if (frame < 0 || frame >= kusarigama.cutFrames) return;
      const next = Math.min(frame + 1, kusarigama.cutFrames - 1);
      const mix =
        next === frame || low
          ? 0
          : T.MathUtils.smoothstep(cursor % 1, 0.16, 0.92);
      const fade = T.MathUtils.smoothstep(impact.ends - visualTime, 0, 0.16);
      const growth = T.MathUtils.lerp(
        0.86,
        1.12,
        T.MathUtils.smoothstep(cutAge, 0, 0.2),
      );
      for (let i = 0; i < (mix > 0.02 ? 2 : 1); i++) {
        const opacity = (i === 0 ? 1 - mix : mix) * fade;
        if (opacity <= 0.02) continue;
        const mesh = this.quad(sickleCut, i === 0 ? frame : next);
        if (!mesh) continue;
        mesh.position.set(impact.x, 0.26 + i * 0.003, impact.z);
        mesh.rotation.set(-Math.PI / 2, -impact.angle + cutAge * 0.7, 0, "YXZ");
        mesh.scale.setScalar(impact.radius * 2.38 * growth);
        mesh.material.opacity = opacity;
      }
      return;
    }
    const normalized = T.MathUtils.clamp(age / INK_VFX_DURATION, 0, 1);
    const lasting = impact.weapon === "seal";
    const frames = Math.max(0, age * INK_VFX_FPS + 1e-8);
    // The print lingers briefly on the ground after the sweep.
    const frame = lasting
      ? Math.min(4, Math.floor(frames))
      : Math.min(INK_FRAMES - 1, Math.floor(frames));
    const next = Math.min(lasting ? 4 : INK_FRAMES - 1, frame + 1);
    const mix =
      !low && next !== frame
        ? T.MathUtils.smoothstep(frames % 1, 0.22, 0.9)
        : 0;
    const entry = T.MathUtils.smoothstep(age, 0, 0.105);
    const abruptImpact =
      impact.weapon === "seal" || impact.weapon === "inkwell";
    const fadeIn = abruptImpact ? 0.38 + 0.62 * entry : entry;
    const fadeOut = T.MathUtils.smoothstep(
      impact.ends - time,
      0,
      lasting ? 0.62 : 0.15,
    );
    const inkOpacity =
      fadeIn *
      fadeOut *
      (lasting ? 1 - 0.45 * T.MathUtils.smoothstep(age, 0.28, 0.65) : 1);
    const isCut = impact.weapon === "katana";
    const offset = isCut ? impact.radius * 0.45 : 0;
    const size = impact.radius * (isCut ? 1.37 : 2.05);
    const swing = low || !isCut ? 0 : T.MathUtils.lerp(-0.17, 0.13, normalized);
    const growth = low
      ? 1
      : T.MathUtils.lerp(
          isCut ? 0.91 : 0.84,
          1.025,
          T.MathUtils.smoothstep(normalized, 0, 0.6),
        );
    const x = impact.x + Math.cos(impact.angle) * offset;
    const z = impact.z + Math.sin(impact.angle) * offset;

    for (let layer = 0; layer < (mix > 0.01 ? 2 : 1); layer++) {
      const opacity = inkOpacity * (layer === 0 ? 1 - mix : mix);
      if (opacity <= 0.01) continue;
      const mesh = this.quad(
        effects[impact.weapon],
        layer === 0 ? frame : next,
      );
      if (!mesh) continue;
      if (impact.weapon === "inkwell") {
        mesh.position.set(x, 0.74 + normalized * 0.48, z);
        this.faceCamera(mesh, camera, impact.angle * 0.1);
      } else {
        mesh.position.set(x, 0.12 + layer * 0.002, z);
        mesh.rotation.set(
          -Math.PI / 2,
          -(impact.angle + (isCut ? 0.5 + swing : 0)),
          0,
          "YXZ",
        );
      }
      mesh.scale.set(size * growth, size * growth, 1);
      mesh.material.opacity = opacity;
    }
  }

  private drawPistols(
    g: Game,
    camera: T.Camera,
    frame: number,
    level: number,
    low: boolean,
    motion: RenderMotion,
  ) {
    for (const barrel of pistolBarrels) {
      const idle =
        (barrel === 0 ? Math.PI : 0) + (low ? 0 : Math.sin(g.time * 2.4) * 0.2);
      const aim = g.pistolAim?.barrels[barrel] ?? idlePistolAim(idle);
      const flash = g.pistolFlashes[barrel];
      const elapsed = flash ? g.time - flash.at : Infinity;
      const kick = 1 - Math.min(1, elapsed / PISTOL_SHIFT_TIME);
      const firingAngle = flash
        ? aim.angle + angleDifference(aim.angle, flash.angle) * kick ** 2
        : aim.angle;
      const reach = flash
        ? T.MathUtils.lerp(aim.reach, flash.reach, kick ** 2)
        : aim.reach;
      const roll = this.screenAngle(firingAngle);
      const muzzle = pistolMuzzle(
        motion,
        { angle: firingAngle, reach },
        barrel,
      );
      const flipped = Math.cos(roll) < 0;
      const region = barrel === 0 ? "black" : "white";
      const drawing = this.quad(
        evolvedWeaponSheets.pistols,
        level,
        region,
        flipped,
        weaponEvolutionArt.cell,
      );
      const mesh =
        drawing ?? this.quad(weaponSheets.pistols, frame, region, flipped);
      if (mesh) {
        // Recoil compresses toward the muzzle, keeping the flash anchored to the barrel.
        const width = 1.52 - (low ? 0 : kick ** 2 * 0.11);
        const height = 0.76;
        const [muzzleX, muzzleY] = drawing
          ? weaponEvolutionArt.muzzles[level][barrel]
          : [0.95, barrel === 0 ? 0.52 : 0.62];
        const bob = low
          ? 0
          : Math.sin(g.time * 5 + barrel * 1.8) * 0.045 * (1 - kick);
        this.faceCamera(
          mesh,
          camera,
          roll + (low ? 0 : kick * (flipped ? -1 : 1) * 0.11),
        );
        this.offset
          .set(
            (muzzleX - 0.5) * width,
            (muzzleY - 0.5) * height * (flipped ? -1 : 1),
            0,
          )
          .applyQuaternion(mesh.quaternion);
        mesh.position
          .set(muzzle.x, PISTOL_HEIGHT + bob, muzzle.z)
          .sub(this.offset);
        mesh.scale.set(width, height, 1);
        mesh.renderOrder = heldWeaponOrder;
      }

      const flare = this.muzzleFlares[barrel];
      flare.visible = !!flash && elapsed < 0.095;
      if (flare.visible && flash) {
        const strength = 1 - elapsed / 0.095;
        this.faceCamera(flare, camera, this.screenAngle(flash.angle) + 0.2);
        flare.position.set(flash.x, PISTOL_HEIGHT, flash.z);
        const size = 0.13 + strength * (low ? 0.13 : 0.27);
        flare.scale.set(size * 1.35, size * 0.57, 1);
        flare.material.opacity = strength * 0.85;
      }
    }
  }

  private drawKusarigama(g: Game, low: boolean, motion: RenderMotion) {
    const links = this.chainLinks;
    links.count = 0;
    for (const trail of this.sickleTrails) trail.visible = false;
    const owned = g.build.weapons.kusarigama;
    if (!owned || g.state === "title" || g.player.hp <= 0) return;

    this.sheet(sickleCut);
    const level = kusarigama.levels[owned - 1];
    const { art } = kusarigama;
    const radius = level.radius;
    const bladeScale = 1 + passiveValue(g.build.passives, "range");
    const scale = art.scale * 1.08 * bladeScale;
    const hiltX = (0.5 - art.pivotX / art.frameSize) * scale;
    const hiltY = (art.pivotY / art.frameSize - 0.5) * scale;
    const { x, z, time, sickleAngle } = motion;
    const trailRadius = Math.hypot(radius + sickleBladeOut * bladeScale, sickleBladeSide * bladeScale);
    const trailOffset = Math.atan2(sickleBladeSide * bladeScale, radius + sickleBladeOut * bladeScale);
    for (let blade = 0; blade < level.blades; blade++) {
      const angle = sickleAngle + blade * Math.PI;
      const cos = Math.cos(angle),
        sin = Math.sin(angle);
      const height = low ? 0.25 : 0.3 + Math.sin(angle * 2 + time * 1.3) * 0.09;
      const mesh =
        this.quad(
          evolvedSickleBlades,
          owned - 1,
          blade === 0 ? "black" : "white",
          false,
          weaponEvolutionArt.cell,
        ) ?? this.quad(weaponSheets.kusarigama, 0);
      if (mesh) {
        mesh.position.set(
          x + (radius + hiltY) * cos - hiltX * sin,
          height,
          z + (radius + hiltY) * sin + hiltX * cos,
        );
        mesh.rotation.set(-Math.PI / 2, -angle - Math.PI / 2, 0, "YXZ");
        mesh.scale.setScalar(scale);
        mesh.renderOrder = heldWeaponOrder;
      }
      const trail = this.sickleTrails[blade];
      trail.visible = !low && !!mesh;
      trail.position.set(x, height - 0.025, z);
      trail.rotation.set(-Math.PI / 2, -angle - trailOffset, 0, "YXZ");
      trail.scale.setScalar(trailRadius);
      const linkCount = Math.ceil(radius / 0.182);
      const accent = level.chainDamage ? 0x705063 : 0xbe9668;
      for (
        let i = 1;
        i <= linkCount && links.count < links.instanceMatrix.count;
        i++
      ) {
        const fraction = i / linkCount;
        const distance = radius * fraction;
        const bow = Math.sin(fraction * Math.PI);
        const drag = low
          ? 0
          : bow * (0.1 + 0.043 * Math.sin(time * 7 - fraction * 4));
        const elevation =
          T.MathUtils.lerp(0.84, height, fraction) - (low ? 0 : 0.19 * bow);
        const pose = this.statusPose;
        pose.position.set(
          x + distance * cos + drag * sin,
          elevation,
          z + distance * sin - drag * cos,
        );
        pose.rotation.set(-Math.PI / 2, -angle, 0, "YXZ");
        pose.scale.set(0.147, i % 2 ? 0.069 : 0.045, 1);
        pose.updateMatrix();
        const index = links.count++;
        links.setMatrixAt(index, pose.matrix);
        links.setColorAt(
          index,
          this.statusColor.setHex(i % 2 ? accent : 0x98785c),
        );
      }
    }
    links.instanceMatrix.needsUpdate = true;
    if (links.instanceColor) links.instanceColor.needsUpdate = true;
  }

  private drawRangedImpacts(g: Game, camera: T.Camera, low: boolean) {
    if (g.build.weapons.bow) this.sheet(arrowHit);
    if (g.build.weapons.disc) this.sheet(discHit);
    const hits = g.rangedInk.impacts;
    const first = low
      ? Math.max(0, hits.length - rangedImpactTuning.reducedCapacity)
      : 0;
    const [width, height] = rangedImpactTuning.frameSize;
    for (let i = first; i < hits.length; i++) {
      const hit = hits[i];
      const frame = rangedImpactFrame(g.time - hit.at);
      if (frame === undefined) continue;
      const disc = hit.kind === "disc";
      const mesh = this.quad(disc ? discHit : arrowHit, frame);
      if (!mesh) continue;

      const [px, py] = disc
        ? rangedImpactTuning.discPivot
        : rangedImpactTuning.arrowPivots[frame];
      const size =
        ((disc ? 2.27 : 2.42) +
          (hit.level >= 2 ? 0.37 : 0) +
          (hit.kind === "cut" ? 0.28 : 0)) *
        (low ? 0.84 : 1);
      mesh.position.set(hit.x, hit.height, hit.z);
      mesh.scale.setScalar(size);
      this.faceCamera(mesh, camera, this.screenAngle(hit.angle));
      mesh.translateX((0.5 - px / width) * size);
      mesh.translateY((py / height - 0.5) * size);
      mesh.translateZ(0.22 + (hit.height - 0.87) * 0.24);
      mesh.renderOrder = 2;
    }
  }

  draw(
    g: Game,
    camera: T.OrthographicCamera,
    low: boolean,
    motion: RenderMotion,
    blend: number,
  ) {
    this.used = 0;
    this.inverseCamera.copy(camera.quaternion).invert();
    const { x: playerX, z: playerZ, time } = motion;
    const dt = time - this.lastTime;
    if (dt < 0 || low) this.lagX = this.lagZ = 0;
    else if (dt > 0) {
      const drag = 0.048 / dt;
      this.lagX = T.MathUtils.damp(
        this.lagX,
        T.MathUtils.clamp((this.lastX - playerX) * drag, -0.3, 0.3),
        14,
        dt,
      );
      this.lagZ = T.MathUtils.damp(
        this.lagZ,
        T.MathUtils.clamp((this.lastZ - playerZ) * drag, -0.3, 0.3),
        14,
        dt,
      );
    }
    this.lastTime = time;
    this.lastX = playerX;
    this.lastZ = playerZ;
    for (const flare of this.muzzleFlares) flare.visible = false;
    let slot = 0;
    const dualPistols = !!g.build.weapons.pistols;
    for (const id of castWeaponIds) {
      const owned = g.build.weapons[id];
      if (!owned) continue;
      // Prepare both blades on equip so they are ready for the first hit.
      this.sheet(effects[id]);
      const cast = g.inkCasts[id];
      const level = cast?.level ?? owned - 1;
      const progress = cast ? castFrame(cast, g.time) : 0;
      const frame = Math.max(
        0,
        Math.min(INK_FRAMES - 1, Math.floor(progress + 1e-8)),
      );
      if (id === "pistols") {
        this.drawPistols(g, camera, frame, level, low, motion);
        continue;
      }
      const position = slot++;
      const drawing = this.quad(
        evolvedWeaponSheets[id],
        level,
        "full",
        false,
        weaponEvolutionArt.cell,
      );
      const mesh = drawing ?? this.quad(weaponSheets[id], frame);
      if (mesh) {
        const side = position === 1 ? -1 : 1;
        const phase = time * 5 + position * 2.2;
        const companion = dualPistols
          ? pistolCompanionSlots[position]
          : undefined;
        const slotX = companion?.x ?? side * (position === 2 ? 0.44 : 1.14);
        const slotZ = companion?.z ?? (position === 2 ? -1.09 : 0.05);
        const x = playerX + slotX + this.lagX;
        const z = playerZ + slotZ + this.lagZ;
        const drift = low ? 0 : Math.sin(phase) * 0.14;
        const bob = low ? 0 : Math.cos(phase * 1.3) * 0.12;
        let roll =
          (low ? 0 : Math.sin(phase + 0.5) * 0.13) +
          (drawing ? levelPoseRoll[id][frame] : 0);
        mesh.position.set(x + drift, 0.93 + bob, z);
        mesh.scale.setScalar(heldInkSize);
        mesh.renderOrder = heldWeaponOrder;

        if (cast && id === "seal") {
          const age = g.time - cast.starts;
          const next = cast.events[cast.event];
          const last = cast.events[Math.max(0, cast.event - 1)];
          const prepare =
            next === undefined
              ? 1
              : (age - (cast.event ? last : 0)) /
                (next - (cast.event ? last : 0));
          const toss =
            next === undefined
              ? 0
              : Math.sin(Math.PI * T.MathUtils.clamp(prepare, 0, 1)) ** 1.45;
          const move = T.MathUtils.smoothstep(
            age,
            0,
            inkWeapons.seal.windup * 0.56,
          );
          const home =
            next === undefined
              ? T.MathUtils.smoothstep(age - last, 0.09, inkWeapons.seal.finish)
              : 0;
          const rebound = cast.event
            ? Math.max(0, 1 - Math.abs(age - last - 0.075) / 0.075) * 0.6
            : 0;
          const blend = cast.targetId < 0 ? 0 : move * (1 - home);
          mesh.position.set(
            T.MathUtils.lerp(x + drift, cast.targetX, blend),
            T.MathUtils.lerp(0.93 + bob, 0.43 + toss * 3.85 + rebound, blend),
            T.MathUtils.lerp(z, cast.targetZ, blend),
          );
          mesh.scale.setScalar(T.MathUtils.lerp(heldInkSize, 2.35, blend));
          roll *= 1 - blend;
        } else if (cast) {
          const swing = Math.sin(Math.PI * Math.min(1, progress / INK_FRAMES));
          const arc = swing * (id === "inkwell" ? 0.72 : 0.58);
          mesh.position.x += Math.cos(cast.angle) * arc;
          mesh.position.z += Math.sin(cast.angle) * arc;
          mesh.position.y += swing * 0.18;
          roll +=
            this.screenAngle(cast.angle) *
            swing *
            (id === "katana" ? 0.38 : 0.28);
          mesh.scale.setScalar(heldInkSize + swing * 0.12);
        }
        this.faceCamera(mesh, camera, roll);
      }
    }
    this.drawKusarigama(g, low, motion);
    for (const strip of g.paint) this.drawPaint(strip, g.time, low);
    for (const impact of g.inkImpacts)
      this.ground(impact, g.time, low, camera, time);
    this.indicators(g, low, blend);
    this.drawRangedImpacts(g, camera, low);
    for (const shot of g.shots) {
      if (!shot.ink) continue;
      const frame = Math.floor((shot.age ?? 0) * INK_VFX_FPS) % INK_FRAMES;
      const mesh = this.quad(bullets, frame, shot.ink);
      if (!mesh) continue;
      const age = shot.age ?? 0;
      const stretch = low
        ? 1
        : 0.87 + 0.24 * T.MathUtils.smoothstep(age, 0, 0.09);
      mesh.position.set(renderX(shot, blend), PISTOL_HEIGHT, renderZ(shot, blend));
      mesh.scale.set(1.55 * stretch, 0.775 / stretch * ((shot.width ?? 0.22) / 0.22), 1);
      this.velocity
        .set(shot.vx, 0, shot.vz)
        .applyQuaternion(this.inverseCamera);
      this.spin.setFromAxisAngle(
        this.normal,
        Math.atan2(this.velocity.y, this.velocity.x),
      );
      mesh.quaternion.copy(camera.quaternion).multiply(this.spin);
    }
    for (let i = this.used; i < this.quads.length; i++)
      this.quads[i].mesh.visible = false;
  }

  dispose() {
    this.group.removeFromParent();
    this.sickleTrailGeometry.dispose();
    this.sickleTrailMaterial.dispose();
    for (const { mesh } of this.quads) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    for (const flare of this.muzzleFlares) flare.material.dispose();
    this.muzzleGeometry.dispose();
    for (const mesh of [this.marks, this.drops, this.chainLinks]) {
      mesh.geometry.dispose();
      (mesh.material as T.Material).dispose();
    }
    for (const sheet of this.sheets.values()) sheet.texture.dispose();
  }
}
