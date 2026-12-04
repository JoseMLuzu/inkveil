import * as T from "three";
import { archiveCanvas, archiveRandom, archiveTexture } from "./archive-paper";
import { C, P, W, clamp } from "./config";
import { fusionAnimationDuration, fusionRecipes, type FusionId } from "./fusion-config";
import { blotTexture, inkDropTexture, nibTexture, ribbonTexture, sentenceSigilTexture, wetPoolTexture } from "./fusion-effect-art";
import type { FusionCast } from "./fusion-combat";
import { paintLength } from "./ink-status";
import type { Game } from "./model";
import type { RenderMotion } from "./render-motion";

const TAU = Math.PI * 2;

function strokesTexture(kind: "ring" | "arc" | "streak") {
  const ring = kind !== "streak";
  const arc = kind === "arc";
  const ctx = archiveCanvas(192, ring ? 192 : 64);
  const random = archiveRandom(ring ? 917 : 248);
  ctx.lineCap = "round";
  if (ring) {
    for (let j = 0; j < 5; j++) {
      ctx.strokeStyle = j === 2 ? "#c08b7c" : j % 2 ? "#24101f" : "#4e273e";
      ctx.lineWidth = j === 2 ? 2.8 : 5 + j * 1.8;
      ctx.beginPath();
      ctx.arc(96, 96, 73 + j * 2.7, arc ? -1.35 + j * .08 : j,
        arc ? 1.38 + j * .1 : j + 4.9 + j * .13);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 46; i++) {
    ctx.strokeStyle = i % 4 === 0 ? "#fff2d7" : i % 3 === 0 ? "#633e50" : "#281c2d";
    ctx.lineWidth = random() * 3 + 0.6;
    ctx.globalAlpha = 0.3 + random() * 0.7;
    ctx.beginPath();
    if (ring) {
      const angle = arc ? random() * 1.9 - 1.65 : random() * TAU;
      ctx.arc(96, 96, 68 + random() * 22, angle, angle + 0.25 + random() * (arc ? 1.65 : 3.2));
    } else {
      const y = 22 + random() * 19;
      ctx.moveTo(2 + random() * 27, y);
      ctx.quadraticCurveTo(97, y + (random() - 0.5) * 39, 158 + random() * 32, y + (random() - 0.5) * 12);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const angle = arc ? random() * 3.55 - 1.75 : random() * TAU;
    const r = 68 + random() * 25;
    ctx.fillStyle = i % 3 ? "#211625" : "#ffe6bc";
    ctx.beginPath();
    ctx.ellipse(ring ? 96 + Math.cos(angle) * r : 10 + random() * 170,
      ring ? 96 + Math.sin(angle) * r : 9 + random() * 46, 1 + random() * 3, 0.8 + random() * 1.8, angle, 0, TAU);
    ctx.fill();
  }
  return archiveTexture(ctx);
}

function sealTexture() {
  const ctx = archiveCanvas(128, 128);
  ctx.translate(64, 64);
  ctx.rotate(-0.09);
  ctx.fillStyle = "#321c31bd";
  ctx.fillRect(-46, -46, 92, 92);
  ctx.strokeStyle = "#ac635d";
  ctx.lineWidth = 9;
  ctx.strokeRect(-47, -47, 94, 94);
  ctx.strokeStyle = "#ffedcc";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(-43, -43, 86, 86);
  ctx.strokeStyle = "#d7a47e";
  ctx.lineWidth = 5;
  ctx.strokeRect(-35, -35, 70, 70);
  ctx.rotate(Math.PI / 4);
  ctx.strokeRect(-15, -15, 30, 30);
  return archiveTexture(ctx);
}

type EffectBatch = { mesh: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>; alpha: T.InstancedBufferAttribute };

export class AdvancedWeaponEffects {
  private readonly dummy = new T.Object3D();
  private readonly tint = new T.Color();
  private readonly sheenTime = { value: 0 };
  private readonly sheenVisible = { value: 1 };
  private castFade = 1;
  private readonly launches = new WeakMap<FusionCast, { x: number; z: number }>();
  private readonly streak: EffectBatch;
  private readonly ring: EffectBatch;
  private readonly arc: EffectBatch;
  private readonly seal: EffectBatch;
  private readonly ribbon: EffectBatch;
  private readonly darkNib: EffectBatch;
  private readonly ivoryNib: EffectBatch;
  private readonly sigil: EffectBatch;
  private readonly drops: EffectBatch;
  private readonly blot: EffectBatch;
  private readonly pools: EffectBatch;
  private readonly vortex: EffectBatch;
  private readonly batches: EffectBatch[];

  constructor(scene: T.Scene) {
    this.streak = this.batch(scene, strokesTexture("streak"), C.effectsCap + C.shotCap + 52);
    this.ring = this.batch(scene, strokesTexture("ring"), 36, .55);
    this.arc = this.batch(scene, strokesTexture("arc"), 20, .76);
    this.seal = this.batch(scene, sealTexture(), 12, .74);
    this.ribbon = this.batch(scene, ribbonTexture(), 42, 1);
    this.sigil = this.batch(scene, sentenceSigilTexture(), 4, .36);
    this.darkNib = this.batch(scene, nibTexture(false), 12, .64);
    this.ivoryNib = this.batch(scene, nibTexture(true), 12, .28);
    this.drops = this.batch(scene, inkDropTexture(), 82, .86);
    this.blot = this.batch(scene, blotTexture(), 12, .7);
    this.pools = this.batch(scene, wetPoolTexture(), 96, 1);
    this.vortex = this.batch(scene, wetPoolTexture(true), 6, 1);
    this.pools.mesh.renderOrder = -.39;
    this.blot.mesh.renderOrder = -.38;
    this.vortex.mesh.renderOrder = -.37;
    this.batches = [this.streak, this.ring, this.arc, this.seal, this.ribbon, this.sigil,
      this.darkNib, this.ivoryNib, this.drops, this.blot, this.pools, this.vortex];
  }

  private batch(scene: T.Scene, texture: T.Texture, capacity: number, wetness = 0): EffectBatch {
    const geo = new T.PlaneGeometry(1, 1);
    const alpha = new T.InstancedBufferAttribute(new Float32Array(capacity), 1);
    alpha.setUsage(T.DynamicDrawUsage);
    geo.setAttribute("weaponAlpha", alpha);
    const mat = new T.MeshBasicMaterial({
      map: texture, transparent: true, depthWrite: false, toneMapped: false,
      fog: false, side: T.DoubleSide, alphaTest: 0.02,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.sheenTime = this.sheenTime;
      shader.uniforms.sheenVisible = this.sheenVisible;
      shader.uniforms.wetness = { value: wetness };
      shader.vertexShader = shader.vertexShader.replace("#include <common>",
        "#include <common>\nattribute float weaponAlpha; varying float vWeaponAlpha;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWeaponAlpha = weaponAlpha;");
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>",
        `#include <common>
        varying float vWeaponAlpha;
        uniform float sheenTime;
        uniform float sheenVisible;
        uniform float wetness;`)
        .replace("#include <map_fragment>", `#include <map_fragment>
          if (wetness * sheenVisible > 0.0) {
            vec2 surface = vMapUv;
            float ripple = sin(surface.y * 19.0 + surface.x * 7.0 - sheenTime * 6.0);
            float flow = surface.x * 8.0 + surface.y * 3.0 + ripple * 0.28 - sheenTime * 4.0;
            float gleam = pow(max(0.0, cos(flow)), 19.0);
            float patches = smoothstep(0.12, 0.94, sin(surface.x * 28.0 - surface.y * 13.0 + sheenTime * 2.5));
            float reflected = gleam * patches * smoothstep(0.08, 0.9, diffuseColor.a)
              * 0.52 * wetness * sheenVisible;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.78, 0.69), reflected);
          }
        `)
        .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.a *= vWeaponAlpha;");
    };
    const mesh = new T.InstancedMesh(geo, mat, capacity);
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = -0.35;
    scene.add(mesh);
    return { mesh, alpha };
  }

  private put(batch: EffectBatch, x: number, z: number, width: number, height: number, angle: number, opacity: number, y = 0.12, tint = 0xffffff) {
    const { mesh, alpha } = batch;
    opacity *= this.castFade;
    if (mesh.count >= alpha.count || opacity <= 0.02 || width <= 0.01) return;
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.set(-Math.PI / 2, 0, -angle);
    this.dummy.scale.set(width, height, 1);
    this.dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count, this.dummy.matrix);
    mesh.setColorAt(mesh.count, this.tint.setHex(tint));
    alpha.setX(mesh.count++, opacity);
  }

  private line(x: number, z: number, tx: number, tz: number, width: number, alpha: number, height?: number, tint?: number, batch = this.streak) {
    this.put(batch, (x + tx) / 2, (z + tz) / 2,
      Math.hypot(tx - x, tz - z), width, Math.atan2(tz - z, tx - x), alpha, height, tint);
  }

  private inkBurst(x: number, z: number, age: number, size: number, angle: number, count: number, tint = 0xffffff) {
    if (age < 0 || age > .63) return;
    for (let i = 0; i < count; i++) {
      const airtime = .21 + (i % 5) * .031;
      const flight = clamp(age / airtime, 0, 1);
      const distance = size * (1 - (1 - flight) ** 2) * (.34 + (i % 5) * .16);
      const direction = i * 2.39996 + angle;
      const px = x + Math.cos(direction) * distance;
      const pz = z + Math.sin(direction) * distance;
      const radius = .22 + (i % 4) * .107;
      if (age < airtime) {
        const peak = 4 * flight * (1 - flight);
        this.put(this.drops, px, pz,
          radius * (2.35 - flight * .92), radius * (.76 + peak * .36), direction,
          1 - flight * .19, .2 + peak * (.56 + (i % 3) * .34), tint);
      } else if (i % 2 === 0) {
        const settling = clamp((age - airtime) / .10, 0, 1);
        const dry = clamp((age - airtime) / (.63 - airtime), 0, 1);
        const stain = radius * (1.32 + 1.3 * settling);
        this.put(this.pools, px, pz, stain, stain * .75, direction, .8 * (1 - dry ** 1.18), .106, tint);
      }
    }
  }

  private launchOrigin(cast: FusionCast, weapon?: T.Vector3) {
    let origin = this.launches.get(cast);
    if (!origin) {
      origin = weapon ? { x: weapon.x, z: weapon.z } : cast.origin;
      this.launches.set(cast, origin);
    }
    return origin;
  }

  private splitSentence(cast: FusionCast, age: number, low: boolean, weapon?: T.Vector3) {
    if (age < 0) return;
    const [cross, volley] = cast.pulses;
    const launchAt = cross.at - .24;
    const sinceCross = age - cross.at;
    const sinceVolley = age - volley.at;

    if (age >= 0 && age < launchAt && weapon) {
      const draw = clamp(age / launchAt, 0, 1);
      for (const side of [-1, 1]) {
        const sideOffset = side * (.49 + draw * .12);
        this.put(side < 0 ? this.darkNib : this.ivoryNib,
          weapon.x - Math.sin(cast.angle) * sideOffset, weapon.z + Math.cos(cast.angle) * sideOffset,
          .64 + draw * .91, .35 + draw * .19, cast.angle + side * (1 - draw) * .32,
          .32 + draw * .66, .74);
      }
    } else if (sinceCross < 0) {
      const origin = this.launchOrigin(cast, weapon);
      const dx = cast.x - origin.x;
      const dz = cast.z - origin.z;
      const length = Math.hypot(dx, dz) || 1;
      const p = clamp((age - launchAt) / (cross.at - launchAt), 0, 1);
      const back = Math.max(0, p - (low ? .22 : .4));
      for (const side of [-1, 1]) {
        const spread = Math.min(length * .31, 2.5) * side;
        const offset = Math.sin(p * Math.PI) * spread;
        const trail = Math.sin(back * Math.PI) * spread;
        const x = origin.x + dx * p - dz / length * offset;
        const z = origin.z + dz * p + dx / length * offset;
        const fromX = origin.x + dx * back - dz / length * trail;
        const fromZ = origin.z + dz * back + dx / length * trail;
        this.line(fromX, fromZ, x, z, side < 0 ? 1.32 : 1.7, .94, .62,
          side < 0 ? 0xe4aebb : 0xffe7ae, this.ribbon);
        this.put(side < 0 ? this.darkNib : this.ivoryNib, x, z, 2.38, .96,
          Math.atan2(z - fromZ, x - fromX), .98, .75);
      }
    }

    if (sinceCross >= 0 && sinceVolley < .39) {
      const opening = 1 - (1 - clamp(sinceCross / .12, 0, 1)) ** 2;
      const bleed = clamp(sinceVolley / .39, 0, 1);
      const expansion = clamp(sinceVolley / .16, 0, 1);
      const diameter = (2.8 + opening * 3.25 + expansion * 2.4) * cast.scale;
      const turn = low ? 0 : sinceCross * 1.65;
      this.put(this.sigil, cast.x, cast.z, diameter, diameter,
        cast.angle + turn, .98 * (1 - bleed ** 1.45), .14);
      if (!low) {
        const blot = diameter * (1.18 + expansion * .41);
        this.put(this.blot, cast.x, cast.z, blot, blot * .96, cast.angle, .78 * opening * (1 - bleed ** 1.7), .115);
        this.put(this.ring, cast.x, cast.z, diameter * 1.14, diameter * 1.14,
          cast.angle - turn, .55 * (1 - bleed), .12, 0xffa984);
        this.inkBurst(cast.x, cast.z, sinceCross, 2.4 * cast.scale, cast.angle, 11);
      }
      for (const area of cross.areas) {
        if (!("from" in area) || sinceCross > .23) continue;
        this.line(area.from.x, area.from.z, area.to.x, area.to.z, area.width * .93,
          (1 - sinceCross / .23) ** 1.65, .16, 0xffd2a1, this.ribbon);
      }
    }

    if (!low) this.inkBurst(cast.x, cast.z, sinceVolley, 6.3 * cast.scale, cast.angle, 18, 0xffdbac);
    if (sinceVolley < 0 || sinceVolley > .41) return;
    const reach = .36 + .64 * (1 - (1 - clamp(sinceVolley / .15, 0, 1)) ** 2);
    const fade = (1 - sinceVolley / .41) ** 1.25;
    for (const [i, area] of volley.areas.entries()) {
      if (!("from" in area)) continue;
      const dx = area.to.x - area.from.x;
      const dz = area.to.z - area.from.z;
      const x = area.from.x + dx * reach;
      const z = area.from.z + dz * reach;
      const head = i % 2 === 0 ? this.ivoryNib : this.darkNib;
      this.line(area.from.x + dx * .15, area.from.z + dz * .15, x, z,
        area.width * (low ? 1.28 : 2.05), fade * .94, .24, 0xffd29d, this.ribbon);
      this.put(head, x, z, 2.48 * cast.scale, .98 * cast.scale,
        Math.atan2(dz, dx), fade, .49);
    }

  }

  private cast(id: FusionId, cast: FusionCast, time: number, low: boolean, weapon?: T.Vector3) {
    const age = (time - cast.started) * cast.speed;
    this.castFade = clamp((fusionAnimationDuration - age) / .15, 0, 1);
    if (id === "split_sentence") {
      this.splitSentence(cast, age, low, weapon);
      return;
    }
    const motion = fusionRecipes[id].motion;
    for (const pulse of cast.pulses) {
      const since = age - pulse.at;
      if (since < -0.24 || since > (low ? .38 : .63)) continue;
      if (since < 0 && pulse === cast.pulses[0] && (motion === "guns" || motion === "bow" || motion === "brush")) {
        const travel = clamp((since + 0.24) / 0.24, 0, 1);
        const origin = this.launchOrigin(cast, weapon);
        const dx = cast.x - origin.x;
        const dz = cast.z - origin.z;
        const back = Math.max(0, travel - 0.28);
        const length = Math.hypot(dx, dz) || 1;
        const paths = id === "crossfire_script" ? 2 : 1;
        for (let i = 0; i < paths; i++) {
          const side = paths === 1 ? 0 : i === 0 ? -1 : 1;
          const offset = Math.sin(travel * Math.PI) * side * Math.min(length * 0.19, 1.65);
          const start = Math.sin(back * Math.PI) * side * Math.min(length * 0.19, 1.65);
          this.line(
            origin.x + dx * back - dz / length * start, origin.z + dz * back + dx / length * start,
            origin.x + dx * travel - dz / length * offset, origin.z + dz * travel + dx / length * offset,
            motion === "brush" ? 2.65 : 1.18, 0.98, 0.68, i ? 0xfaf0e3 : 0xe2acbc, this.ribbon,
          );
        }
      }
      for (const area of pulse.areas) {
        const alpha = since < 0 ? (since + 0.24) * 0.9 : 0.98 * Math.max(0, 1 - since / 0.45) ** 1.57;
        const t = clamp(since / 0.085, 0, 1);
        if ("from" in area) {
          const start = motion === "guns" || motion === "bow" ? 0.5 : 0;
          const spread = since < 0 ? 1 : Math.max(0.24, t);
          const dx = area.to.x - area.from.x;
          const dz = area.to.z - area.from.z;
          const a = start * (1 - spread);
          const b = start + (1 - start) * spread;
          this.line(area.from.x + dx * a, area.from.z + dz * a, area.from.x + dx * b, area.from.z + dz * b,
            area.width * (since < 0 ? 0.43 : 1.42), alpha,
            .17, id === "living_mural" ? 0xe4b4ca : 0xffdaac, since < 0 ? this.streak : this.ribbon);
          if (!low && since >= 0) {
            const tint = id === "living_mural" ? 0xd991ce : 0xd9b5ed;
            const direction = Math.atan2(dz, dx);
            this.inkBurst(area.to.x, area.to.z, since, 1.9 * cast.scale, direction, 7, tint);
            if (id === "crossfire_script") {
              this.inkBurst(area.from.x, area.from.z, since, 1.55 * cast.scale, direction + Math.PI, 4, tint);
              const length = Math.hypot(dx, dz);
              this.put(this.streak, (area.from.x + area.to.x) / 2, (area.from.z + area.to.z) / 2,
                length * t, area.width * .59, direction, alpha * .86, .225, 0xffdfef);
            } else {
              const size = cast.scale * (2.6 + t * 1.26);
              this.put(this.blot, area.to.x, area.to.z, size, size, direction, alpha * .83, .11, tint);
            }
          }
        } else if (id === "final_decree" || motion === "stamp") {
          const size = area.radius * 2;
          this.put(this.seal, area.x, area.z, size, size, cast.angle, since < 0 ? 0.24 : alpha);
          if (since >= -0.21 && since < 0) {
            const drop = (-since / 0.21) ** 0.65;
            this.put(this.seal, area.x, area.z, size * 0.74, size * 0.74,
              cast.angle + drop * 0.24, 0.8, 0.25 + drop * 4);
          }
          if (since >= 0 && !low) {
            const splash = size * (motion === "stamp" ? 1.22 : .94) * (.44 + t * .56);
            this.put(this.blot, area.x, area.z, splash, splash,
              cast.angle, alpha * .9, .106, motion === "stamp" ? 0xffa1ab : 0xffc28f);
            this.put(this.ring, area.x, area.z, size * t, size * t, cast.angle, alpha * .84, .16, 0xffb691);
            this.inkBurst(area.x, area.z, since, area.radius, cast.angle,
              motion === "stamp" ? 16 : 9, motion === "stamp" ? 0xffa4a5 : 0xffcf9a);
          }
        } else {
          const size = area.radius * (since < 0 ? 2.11 : 1.52 + t * 0.65);
          const accent = id === "severed_verse" ? this.arc : this.ring;
          const direction = id === "severed_verse" ? Math.atan2(area.z - cast.z, area.x - cast.x) : cast.angle;
          const tint = id === "plaguewheel" ? 0xebacdd : id === "endless_margin" ? 0xf6cf91 : 0xe5d8ff;
          const first = pulse === cast.pulses[0];
          const spin = low ? 0 : since * (first ? 2.45 : -3.2);
          this.put(accent, area.x, area.z, size, size, direction + spin, alpha, .15, tint);
          if (!low && since >= 0) {
            this.inkBurst(area.x, area.z, since, area.radius, direction + (first ? 0 : Math.PI), 9, tint);
            if (id === "plaguewheel" && first) {
              const diameter = area.radius * (.96 + t * .83);
              this.put(this.vortex, area.x, area.z, diameter, diameter, direction - since * 6,
                alpha * .9, .12, 0xf2b9e4);
            } else if (id === "endless_margin" || id === "severed_verse") {
              const counter = id === "endless_margin" ? direction + Math.PI : direction;
              this.put(this.arc, area.x, area.z, size * .88, size * .88,
                counter + spin * 1.8, alpha * .76, .185, tint);
            }
          }
          if (since >= 0 && area.inner)
            this.put(this.ring, area.x, area.z, area.inner * 2.3, area.inner * 2.3,
              -cast.angle - spin * 1.2, alpha * .65, .145, tint);
        }
      }
    }
  }

  draw(g: Game, motion: RenderMotion, low: boolean, held: ReadonlyMap<FusionId, T.Vector3>) {
    this.sheenTime.value = motion.time;
    this.sheenVisible.value = low ? 0 : 1;
    for (const batch of this.batches) batch.mesh.count = 0;
    for (const [id, cast] of g.fusionCombat.casts) this.cast(id, cast, motion.time, low, held.get(id));
    this.castFade = 1;
    if (!low) {
      for (const strip of g.paint) {
        if (!strip.fusionPaint) continue;
        const live = Math.max(0, strip.ends - motion.time);
        const opacity = Math.min(1, live * .9) * .81;
        const travel = paintLength(strip, motion.time);
        if (travel <= 0) continue;
        const dx = Math.cos(strip.angle) * travel;
        const dz = Math.sin(strip.angle) * travel;
        const mural = strip.fusionPaint === "mural";
        const color = mural ? 0xf7acd7 : 0xffb18f;
        this.put(this.pools, strip.x + dx * (mural ? .84 : .51), strip.z + dz * (mural ? .84 : .51),
          mural ? strip.width * 1.75 : travel * 1.38, strip.width * 1.33,
          strip.angle, opacity, .105, color);
        if (mural) this.line(strip.x + dx * .14, strip.z + dz * .14, strip.x + dx, strip.z + dz,
          strip.width * .63, opacity * .78, .109, color, this.ribbon);
      }
    }
    for (const shot of g.shots) {
      if (shot.style !== "ember-chain") continue;
      this.line(shot.x - shot.vx * 0.07, shot.z - shot.vz * 0.07, shot.x + shot.vx * 0.025,
        shot.z + shot.vz * 0.025, 0.68, 1, 0.68, 0xffc988);
    }
    for (const fx of g.effects) {
      const age = 1 - fx.life / fx.maxLife;
      if (fx.kind === "trail") {
        this.put(this.streak, fx.x, fx.z, 1.72, 2.1 - age * 0.34, fx.angle, (1 - age) * 0.64, 0.12, 0xffb266);
      } else if (fx.kind === "ember-link") {
        const length = fx.radius * Math.min(1, age * 3.7);
        this.line(fx.x, fx.z, fx.x + Math.cos(fx.angle) * length, fx.z + Math.sin(fx.angle) * length,
          0.8 * (1 - age), 1 - age, 0.53, 0xffcb87);
      }
    }
    if (g.build.evolved.includes("orbit")) {
      const reach = W.orbit.sunRadius * (1 + (g.build.passives.range ?? 0) * P.range);
      this.put(this.ring, motion.x, motion.z, reach * 2.13, reach * 2.13, motion.time * 1.7, 0.86, 0.13, 0xffbf76);
      if (!low) this.put(this.ring, motion.x, motion.z, reach * 1.87, reach * 1.87, -motion.time * 1.3, 0.54, 0.14, 0xff9b59);
    }
    for (const { mesh, alpha } of this.batches) {
      if (mesh.count === 0) continue;
      mesh.instanceMatrix.needsUpdate = true;
      alpha.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    for (const { mesh } of this.batches) {
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
  }
}
