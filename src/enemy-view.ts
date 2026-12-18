import { AttackMarks } from "./attack-marks";
import { archiveCanvas, archiveTexture, archiveRandom } from "./archive-paper";
import { gardenAtlas, thorn, petal } from "./garden-art";
import { gardenFrames, GardenMotion } from "./garden-motion";
import { gardenRig, gardenSeam } from "./garden-rig";
import { garden, gardenEntry, GardenKind as K, gardenRules as rules } from "./garden-config";
import { entranceDuration } from "./boss-motion";
import { PuppetStage } from "./puppet-stage";
import puppet from "/assets/enemies/bosses/Titiritero/el_titiritero.png?url";
import binder from "/assets/enemies/bosses/Encuadernador/Encuadernador_Base.png?url";
import flower from "/assets/enemies/bosses/Flor_Marchita/Flor_Marchita_Base.png?url";
import type { ScenarioId } from "./archive-layout";
import { bossRules, volleyAngle, volleySize } from "./boss-config";
import { FlowerPose, flowerRig } from "./flower-motion";
import type { BossCast } from "./boss-attacks";
import { BinderPose, binderRig } from "./binder-motion";
import { renderX, renderZ } from "./render-motion";
import * as T from "three";
import { AI, C, clamp } from "./config";
import { melt } from "./quill-ink";
import { BossEntrance, drawBossInk } from "./boss-entrance";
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
export const enemyVisualScale = [1.28, 1.27, 1.31, 1.24, 1, 1.67, 1, 1, 1, 1, 1, 1] as const;

export const bossArt = { archivo_olvidado: binder, jardin_de_tinta: flower, teatro_marionetas: puppet };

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

export const enemyAttackArt = (kind: number) => art[kind]?.attack;
export const enemyWalkArt = (kind: number) => art[kind]?.walk;

type SpriteBatch = {
  mesh: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  atlas: T.InstancedBufferAttribute;
  motion?: T.InstancedBufferAttribute;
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
  private readonly marks: AttackMarks;
  private readonly brush: T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private readonly glob: T.InstancedMesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private readonly tint = new T.Color();

  private readonly pose = new GardenMotion();
  private readonly entrance: BossEntrance;
  private stage?: PuppetStage;
  private time = 0;
  private readonly book = new BinderPose();
  private readonly dancer = new FlowerPose();
  private readonly bossPose = { value: new T.Vector4() };

  constructor(private readonly scene: T.Scene) {
    this.entrance = new BossEntrance(scene);
    this.marks = new AttackMarks(scene);
    this.brush = this.mark(new T.PlaneGeometry(1,1), C.enemyCap+rules.trailCap,.87);
    const ctx=archiveCanvas(256,64), rng=archiveRandom(327);
    ctx.fillStyle="white";
    for(let i=0;i<80;i++){
      ctx.globalAlpha=.25+rng()*.64;
      ctx.beginPath();
      ctx.ellipse(8+rng()*240,32+Math.sin(i)*14,12+rng()*27,3+rng()*10,rng()*.26-.13,0,Math.PI*2);
      ctx.fill();
    }
    this.brush.material.map=archiveTexture(ctx);
    this.glob = this.mark(
      new T.IcosahedronGeometry(1, 0),
      enemyTuning.devorador.cap,
      1,
    );
    // The first wave starts immediately.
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
    const boss = url === flower || url === binder;
    const single = boss || url === thorn || url === petal;
    const plant = url === gardenAtlas;
    const columns = single ? 1 : 3;
    const rows = single ? 1 : 2;
    const geometry = boss ? new T.PlaneGeometry(1, 1, 32, 48) : plant ? new T.PlaneGeometry(1, 1, 18, 16) : new T.PlaneGeometry(1, 1);
    const atlas = new T.InstancedBufferAttribute(
      new Float32Array(Math.max(C.enemyCap, C.shotCap) * 4),
      4,
    );
    atlas.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute("atlasPose", atlas);
    const motion = plant ? new T.InstancedBufferAttribute(new Float32Array(atlas.count * 4), 4) : undefined;
    if (motion) geometry.setAttribute("gardenMotion", motion.setUsage(T.DynamicDrawUsage));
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
    texture.magFilter = T.LinearFilter;
    texture.minFilter = plant || boss ? T.LinearMipmapLinearFilter : T.LinearFilter;
    texture.generateMipmaps = plant || boss;
    const material = new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.13,
      depthWrite: url !== puddle,
      toneMapped: false,
      fog: false,
    });
    material.customProgramCacheKey = () => plant ? "garden-rig" : url === flower ? "flower-atlas" : boss ? "binder-atlas" : "enemy-atlas-"+columns+"x"+rows;
    material.onBeforeCompile = (shader) => {
      if (plant) {
        shader.vertexShader = "attribute vec4 gardenMotion; varying vec3 budCell;\n" +
          shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + gardenRig);
        shader.fragmentShader = "varying vec3 budCell;\n" + shader.fragmentShader;
      }
      if (boss) {
        shader.uniforms.pen = this.entrance.pen;
        shader.uniforms.bossPose = this.bossPose;
        shader.vertexShader = "uniform vec4 bossPose;\n" +
          shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + (url === flower ? flowerRig : binderRig));
      }
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nattribute vec4 atlasPose;\nvarying vec2 poseColor;" + (boss ? "varying vec2 bossUV;" : ""),
        )
        .replace(
          "#include <uv_vertex>",
          `
          #include <uv_vertex>
          ${boss ? "bossUV = vMapUv;" : ""}
          float column = mod(atlasPose.x, ${columns}.0);
          float row = floor(atlasPose.x / ${columns}.0);
          vec2 tile = vec2(mix(vMapUv.x, 1.0 - vMapUv.x, atlasPose.y), vMapUv.y);
          tile = mix(vec2(0.5 / 512.0), vec2(1.0 - 0.5 / 512.0), tile);
          vMapUv = (tile + vec2(column, ${rows-1}.0 - row)) / vec2(${columns}.0, ${rows}.0);
          poseColor = atlasPose.zw;
        `,
        );
      shader.fragmentShader = (boss ? "uniform vec4 pen;\n" : "") + shader.fragmentShader
        .replace(
          "#include <common>",
          "#include <common>\nvarying vec2 poseColor;" + (boss ? "varying vec2 bossUV;" : ""),
        )
        .replace(
          "#include <map_fragment>",
          `
          #include <map_fragment>
          ${boss ? drawBossInk : ""}
          ${plant ? gardenSeam : ""}
          diffuseColor.rgb = poseColor.x < 0.0
            ? mix(diffuseColor.rgb, vec3(.008, .003, .008), -poseColor.x)
            : mix(diffuseColor.rgb, vec3(1.0, 0.7, 0.56), poseColor.x);
          diffuseColor.a *= poseColor.y;
        `,
        );
    };
    const mesh = new T.InstancedMesh(geometry, material, atlas.count);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const batch = { mesh, atlas, motion, texture, ready: false };
    this.scene.add(mesh);
    this.batches.set(url, batch);
    return batch;
  }

  begin(camera: T.Camera, time: number) {
    this.time = time;
    this.entrance.reset();
    this.stage?.hide();
    for (const { mesh } of this.batches.values()) mesh.count = 0;
    this.marks.begin();
    this.brush.count = this.glob.count = 0;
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
    if(mesh.count>=atlas.count)return;
    const index = mesh.count++;
    this.object.updateMatrix();
    mesh.setMatrixAt(index, this.object.matrix);
    atlas.setXYZW(index, frame, Number(flip), flash, opacity);
  }

  // Warm up the next wave off camera rather than loading every sheet at startup.
  private prepareWave(time: number) {
    const until = time + 8;
    const warm = (kind: number) => {
      const entry = art[kind]!;
      if (!this.batches.has(entry.walk)) {
        this.batch(entry.walk);
        this.batch(entry.attack);
      }
    };
    if (until >= enemyTuning.tachon.from) warm(Kind.tachon);
    if (until >= enemyTuning.errata.from) {
      warm(Kind.errata);
      this.batch(projectile);
    }
    if (until >= enemyTuning.recorte.from) warm(Kind.recorte);
    if (until >= enemyTuning.devorador.from) {
      warm(Kind.devorador);
      this.batch(puddle);
    }
  }

  prepareGarden() {
    this.batch(gardenAtlas);
    this.batch(thorn);
    this.batch(petal);
  }

  prepareBoss(id: ScenarioId) {
    if (id === "teatro_marionetas") {
      this.stage ??= new PuppetStage(this.scene);
      this.stage.prepare(this.loader);
    } else this.batch(bossArt[id]);
    this.entrance.prepare(this.loader);
  }

  sketch(g: Game, camera: T.Camera, low: boolean) {
    const fallen = g.fallenPuppet;
    if (fallen) this.stage?.draw(g, camera, this.time, low, fallen.x, fallen.z, { death: this.time - fallen.at });
    if (!g.bossSketch || g.state === "lost") return;
    const { x, z, sources = [] } = g.bossSketch;
    const elapsed = this.time - (C.bossAt - entranceDuration(g.scenarioId));
    const absorption = Math.max(0, 1 + elapsed / AI.bossAbsorption);
    if (absorption < .41) {
      for (const source of sources) {
        const f = melt(source, absorption);
        const plant=gardenEntry(source.kind);
        if(plant){
          if(f<1)this.gardenSprite(plant.id,this.pose.sample(plant.id,source.walk),camera,source.x,source.z,source.facing,-f,1-f);
          continue;
        }
        const spec = art[source.kind];
        if (f >= 1 || !spec) continue;
        const walk = this.batch(spec.walk);
        if (!walk.ready) continue;
        const scale = spec.size * enemyVisualScale[source.kind];
        const height = scale * (low ? 1 : 1 - f ** 1.55);
        this.object.position.set(source.x, .04, source.z)
          .addScaledVector(this.up, (.5 - spec.feet) * height);
        this.object.quaternion.copy(camera.quaternion);
        this.object.scale.set(scale * (low ? 1 : 1 + f * .28), height, 1);
        this.sprite(walk, Math.floor(source.walk * walkFps[source.kind]) % 6,
          source.facing > 0, -Math.min(1, f * 3), low ? 1 - f : 1);
      }
    }
    const id = g.scenarioId;
    if (id === "teatro_marionetas") {
      if (elapsed < 0) {
        this.object.position.set(x, .035, z).addScaledVector(this.up, 2.8);
        this.entrance.draw(x, z, this.object.position, this.up, 6.8, 0, low, sources, absorption, 4.5);
      } else this.stage?.draw(g, camera, this.time, low, x, z, { entry: elapsed });
      return;
    }
    const batch = this.batch(bossArt[id]);
    if (!batch.ready) return;
    const progress = clamp(elapsed / AI.bossDrawing, 0, 1);
    const pose = id === "jardin_de_tinta" ? this.dancer : this.book;
    this.placeBoss(camera, x, z, pose.sample(0, 0, g.player.x < x ? -1 : 1, true));
    this.entrance.draw(x, z, this.object.position, this.up, this.object.scale.y, progress, low, sources, absorption, this.object.scale.x);
    if (elapsed >= 0) this.sprite(batch, 0, g.player.x < x);
  }

  private placeBoss(camera: T.Camera, x: number, z: number, pose: FlowerPose | BinderPose) {
    this.bossPose.value.set(pose.stride, pose.reach, pose.flare, pose.sweep);
    this.object.quaternion.copy(camera.quaternion).multiply(this.roll.setFromAxisAngle(this.front, pose.angle));
    this.object.position.set(x, .035, z).addScaledVector(this.up, pose.lift);
    this.object.translateX(pose.x).translateY(pose.y);
    this.object.scale.set(pose.sx, pose.sy, 1);
  }

  private boss(e: Enemy, id: ScenarioId, camera: T.Camera, x: number, z: number, low: boolean, cast?: BossCast) {
    const batch = this.batch(bossArt[id]);
    if (!batch.ready) return false;
    const facing = cast && cast.age < bossRules.resumeWalk[cast.id] ? cast.facing : e.facing;
    const pose = id === "jardin_de_tinta"
      ? this.dancer.sample(this.time, e.walk, facing, low, cast?.id, cast?.age)
      : this.book.sample(this.time, e.walk, facing, low, cast?.id, cast?.age,
          e.phase === 1 ? clamp(1 - e.timer / AI.bossWarning, 0, 1) : 0,
          cast ? 0 : clamp(1 - (AI.bossCooldown - e.timer) / .36, 0, 1) ** 2);
    this.placeBoss(camera, x, z, pose);
    const flash = low ? 0 : Math.min(.36, e.flash * 2.25);
    this.sprite(batch, 0, facing < 0, Math.max(flash, e.phase === 1 ? .1 : 0));
    return true;
  }

  private gardenSprite(id: number, pose: GardenMotion, camera: T.Camera, x: number, z: number,
    facing: number, flash = 0, opacity = 1) {
    const batch = this.batch(gardenAtlas);
    if (!batch.ready || batch.mesh.count >= batch.atlas.count) return;
    const { size, anchorY, anchorX, tile } = gardenFrames[id];
    const height = size * (1 - .14 * Math.max(0, flash));
    this.object.position.set(x + facing * (.5 - anchorX) * size, .04 + pose.lift, z)
      .addScaledVector(this.up, (anchorY - .5) * height);
    this.object.quaternion.copy(camera.quaternion);
    this.object.scale.set(size, height, 1);
    batch.motion!.setXYZW(batch.mesh.count, pose.stride, pose.wind, pose.strike, pose.opening);
    this.sprite(batch, tile, facing < 0, flash, opacity);
  }

  body(e: Enemy, game: Game, camera: T.Camera, low: boolean, x: number, z: number, lag: number) {
    if (e.kind === Kind.boss && game.scenarioId === "teatro_marionetas") {
      this.stage?.draw(game, camera, this.time, low, x, z, { flash: e.flash });
      return true;
    }
    if (e.kind === Kind.boss) return this.boss(e, game.scenarioId, camera, x, z, low, game.bossAttacks.cast);
    const plant=gardenEntry(e.kind);
    if(plant){
      const age = e.attack ? Math.max(0, e.attack.age - lag) : undefined;
      const pose = this.pose.sample(plant.id, e.walk, age, e.kind === K.scarecrow && !e.phase, low);
      this.gardenSprite(plant.id, pose, camera, x, z, e.facing, Math.min(.6, e.flash * 4));
      return true;
    }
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
      const plant=gardenEntry(dead.kind);
      if(plant){
        this.gardenSprite(plant.id,this.pose.sample(plant.id,dead.walk),camera,cue.x,cue.z,dead.facing,.6,1-progress);
        remaining--; continue;
      }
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

  private gardenHazards(g:Game,camera:T.Camera,low:boolean){
    for(const shell of g.garden.shells){
      const left = shell.ends - this.time;
      const shellPose = this.pose.sample(4, 0, garden[4].fin - left, false, low);
      this.gardenSprite(4, shellPose, camera, shell.x, shell.z, 1, 0, clamp(left * 1.5, 0, 1));
    }
    for(const t of g.garden.trails){
      const dx=t.tx-t.x,dz=t.tz-t.z,angle=Math.atan2(dz,dx);
      const dangerous=t.kind===K.runner;
      this.groundMark(this.brush,t.x+dx/2,t.z+dz/2,Math.hypot(dx,dz)+.55,rules.trailWidth*2.5,dangerous?0x201822:0x34312d,angle);
      const batch=this.batch(dangerous?thorn:petal);
      if(!batch.ready)continue;
      for(let i=0;i<=5;i++){
        this.object.position.set(t.x+dx*i/5,.22,t.z+dz*i/5+Math.sin(i*5)*.12);
        this.object.quaternion.copy(camera.quaternion);
        this.object.rotateZ(1.35+Math.sin(i*4)*.48);
        if(dangerous)this.object.scale.set(1.55,.90,1);
        else this.object.scale.setScalar(.56);
        this.sprite(batch,0,false,0,Math.min(1,(t.ends-g.time)*5));
      }
    }
    for(const e of g.enemies){
      const a=e.attack,s=gardenEntry(e.kind);
      if(!a||!s)continue;
      const angle=Math.atan2(a.dz,a.dx);
      if(!a.fired){
        const progress = a.age / s.aviso;
        if(e.kind===K.graft){
          const needles = this.batch(thorn);
          const draw = clamp((a.age / s.aviso - .3) / .7, 0, 1);
          for (const delta of rules.spread) {
            const dir = angle + delta, dx = Math.cos(dir), dz = Math.sin(dir);
            this.marks.draw(e.x + dx*.94, e.z + dz*.94, rules.needleRadius, progress,
              rules.needleLife * rules.needleSpeed, dir);
            if (!low && draw && needles.ready) {
              const reach = .42 + .52 * draw;
              this.object.position.set(e.x + reach*dx, 1.65 - .93*draw, e.z + reach*dz);
              this.direction.set(dx, 0, dz).applyQuaternion(this.inverse);
              this.object.quaternion.copy(camera.quaternion)
                .multiply(this.roll.setFromAxisAngle(this.front, Math.atan2(this.direction.y, this.direction.x)));
              this.object.scale.set(2.2*draw, 1.28*draw, 1);
              this.sprite(needles, 0, false, 0, draw);
            }
          }
        }else if(e.kind===K.bud){
          this.marks.draw(e.x, e.z, 1.4, progress, 0, 0, true);
        }else{
          const length = Math.hypot(a.targetX - a.x, a.targetZ - a.z);
          this.marks.draw(a.x, a.z, e.radius + rules.hitPadding, progress, length, angle);
        }
      }else if(e.kind===K.runner||e.kind===K.vine){
        this.groundMark(this.brush,(a.x+e.x)/2,(a.z+e.z)/2,Math.hypot(e.x-a.x,e.z-a.z),.61,0x291623,angle);
      }else if(!low&&(e.kind===K.blot||e.kind===K.scarecrow)){
        const t=(a.age-s.aviso)/.38;
        if(t>=1)continue;
        const batch=this.batch(petal);
        if(!batch.ready)continue;
        for(let i=-2;i<=2;i++){
          const r=.45+t*.78,dir=angle+i*.58;
          this.object.position.set(e.x+Math.cos(dir)*r,.48+.42*Math.sin(t*Math.PI),e.z+Math.sin(dir)*r);
          this.object.quaternion.copy(camera.quaternion);
          this.object.rotateZ(dir+t*3);this.object.scale.setScalar(.38);
          this.sprite(batch,0,false,0,1-t);
        }
      }
    }
  }

  hazards(g: Game, camera: T.Camera, blend: number,low=false) {
    if(g.scenarioId==="jardin_de_tinta"){
      this.prepareGarden();
      this.gardenHazards(g,camera,low);
    } else this.prepareWave(g.time);
    for (const e of g.enemies) {
      const a = e.attack;
      if (e.kind === Kind.boss && e.phase === 1 && g.scenarioId !== "teatro_marionetas") {
        const count = volleySize(g.bossPattern);
        const ring = g.bossPattern % 2 === 0;
        for (let i = 0; i < count; i++) {
          const angle = volleyAngle(g.bossPattern, e.dx, i);
          const offset = ring ? 1.6 : 2.5;
          this.marks.draw(e.x + Math.cos(angle)*offset, e.z + Math.sin(angle)*offset,
            .315, 1 - e.timer / AI.bossWarning, ring ? 1.65 : 3.35, angle);
        }
      }
      if (!a || a.fired) continue;
      const clip = attackClips[e.kind];
      if (!clip) continue;
      const progress = a.age / clip.event;
      if (e.kind === Kind.recorte) {
        this.marks.draw(a.x, a.z, enemyTuning.recorte.radius, progress);
      } else if (e.kind === Kind.borron) {
        this.marks.draw(e.x, e.z, enemyTuning.borron.range, progress);
      } else if (e.kind === Kind.tachon) {
        this.marks.draw(a.x, a.z, e.radius + enemyTuning.tachon.hitPadding, progress,
          dashTravel(a, g.scenario.obstacles), Math.atan2(a.dz, a.dx));
      } else if (e.kind === Kind.errata) {
        // Errata tracks its target until release, so only preview the muzzle direction.
        const target = g.relic.decoy ?? g.player;
        this.marks.draw(e.x, e.z, .32, progress, 3.1, Math.atan2(target.z-e.z, target.x-e.x));
      } else if (e.kind === Kind.devorador) {
        const {radius, flight} = enemyTuning.devorador;
        this.marks.draw(a.targetX, a.targetZ, radius, a.age / (clip.event + flight), 0, 0, true);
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
        const total = attackClips[Kind.devorador]!.event + enemyTuning.devorador.flight;
        this.marks.draw(zone.x, zone.z, r, 1 + age / total, 0, 0, true);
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
      this.marks.draw(zone.x, zone.z, radius, 1, 0, 0, true);
    }
    for (const shot of g.shots) {
      const needle=shot.style==="thorn";
      if (!needle && shot.style !== "errata") continue;
      const batch = this.batch(needle?thorn:projectile);
      if (!batch.ready) continue;
      this.direction.set(shot.vx, 0, shot.vz).applyQuaternion(this.inverse);
      this.roll.setFromAxisAngle(
        this.front,
        Math.atan2(this.direction.y, this.direction.x),
      );
      this.object.position.set(renderX(shot, blend), 0.72, renderZ(shot, blend));
      this.object.quaternion.copy(camera.quaternion).multiply(this.roll);
      if(needle){
        this.object.scale.set(3.5,2.04,1);
        this.sprite(batch,0,false);
        continue;
      }
      this.object.scale.set(1.68, 1.42, 1);
      this.sprite(batch, Math.floor((shot.age ?? 0) * 10) % 6, false);
    }
  }

  projectileReady(needle=false) {
    return this.batch(needle?thorn:projectile).ready;
  }

  commit() {
    this.marks.commit();
    for (const { mesh, atlas, motion } of this.batches.values()) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.needsUpdate = atlas.needsUpdate = true;
      if (motion) motion.needsUpdate = true;
    }
    for (const mesh of [this.brush, this.glob]) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose() {
    this.marks.dispose();
    this.stage?.dispose();
    this.entrance.dispose();
    this.brush.material.map?.dispose();
    for (const { mesh, texture } of this.batches.values()) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      texture.dispose();
    }
    for (const mesh of [this.brush, this.glob]) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
