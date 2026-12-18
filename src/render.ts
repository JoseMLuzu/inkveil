import { RelicView } from "./relic-view";
import { narrativeTuning, tachaduraTuning, tachaduraImpact } from "./character-config";
import { SpecialAccents } from "./special-accents";
import { NarrativeView } from "./narrative-view";
import { TachaduraView } from "./tachadura-view";
import { ArchiveView, archivePalette } from "./archive-view";
import { archivePageDepth, archivePageWidth, stageBounds } from "./archive-layout";
import { archiveCanvas, archiveTexture } from "./archive-paper";
import { descent } from "./boss-motion";
import { stageDepth } from "./theater-view";
import { BossAttackView } from "./boss-attack-view";
import { EnemyView, enemyVisualScale } from "./enemy-view";
import { Kind } from "./enemy-clips";
import { weaponFeedback } from "./feedback";
import { FeedbackView } from "./feedback-view";
import * as T from "three";
import { AI, C, W, P, clamp } from "./config";
import type { Game } from "./model";
import { InkView } from "./ink-render";
import { RangedInkView } from "./ranged-ink-view";
import { Character } from "./character";
import { AdvancedWeaponEffects } from "./advanced-weapon-effects";
import { FusionView } from "./fusion-view";
import { BlankPageView } from "./blank-page-view";
import { PickupView } from "./pickup-view";
import { CameraFollow, renderX, renderZ, sampleRenderMotion } from "./render-motion";
const night = new T.Color(archivePalette.night),
  dawn = new T.Color(archivePalette.dawn);
const cameraHeight = 28;
const cameraDepth = 22;
const arenaHalfHeight = 9.3;
const portraitHalfWidth = 5.2;
const portraitMaxHalfHeight = 12;
const groundForeshortening =
  cameraHeight / Math.hypot(cameraHeight, cameraDepth);
const archiveFringe = 2.5;

function shadowTexture() {
  const ctx = archiveCanvas(64, 64);
  const shade = ctx.createRadialGradient(32, 32, 3, 32, 32, 32);
  shade.addColorStop(0, "#fffdfaff");
  shade.addColorStop(0.6, "#fffdfa9d");
  shade.addColorStop(1, "#fffdfa00");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 64, 64);
  return archiveTexture(ctx);
}
export class View {
  readonly groundView = { x: 0, z: 0, halfWidth: 0, halfDepth: 0 };
  private readonly ritualPoint = new T.Vector3();
  private readonly follow = new CameraFollow();
  private stageOffset = 0;
  private lastStageTime = -1;
  private readonly motion = { x: 0, z: 0, time: 0, sickleAngle: 0 };
  renderer: T.WebGLRenderer;
  scene = new T.Scene();
  readonly relicView = new RelicView(this.scene);
  ink = new InkView(this.scene);
  fusions = new FusionView(this.scene);
  advancedEffects = new AdvancedWeaponEffects(this.scene);
  rangedInk = new RangedInkView(this.scene);
  archive: ArchiveView;
  bossView = new BossAttackView(this.scene);
  enemyView = new EnemyView(this.scene);
  feedback = new FeedbackView(this.scene);
  camera = new T.OrthographicCamera();
  needsRedraw = true;
  character: Character;
  blankPage: BlankPageView;
  tachadura: TachaduraView;
  narrative = new NarrativeView(this.scene);
  specialAccents = new SpecialAccents(this.scene);
  private readonly aimRay = new T.Raycaster();
  private readonly aimScreen = new T.Vector2();
  private readonly ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
  private readonly aimPoint = new T.Vector3();
  player: T.Group;
  ambient = new T.HemisphereLight(archivePalette.sky, archivePalette.earth, 2);
  sunlight = new T.DirectionalLight(archivePalette.moon, 1.72);
  dummy = new T.Object3D();
  color = new T.Color();
  damageTint = new T.Color(0xffdfbd);
  bodies: T.InstancedMesh[] = [];
  eyes: T.InstancedMesh;
  shadows: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>;
  shots: T.InstancedMesh;
  pickups: T.InstancedMesh;
  pickupView: PickupView;
  effects: T.InstancedMesh;
  cones: T.InstancedMesh;
  orbit: T.InstancedMesh;
  private readonly reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  low = this.reducedMotion.matches;
  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.setClearColor(night);
    this.scene.fog = new T.FogExp2(archivePalette.night, 0.014);
    this.scene.add(this.ambient, this.sunlight);
    this.sunlight.position.set(-10, 20, -10);
    this.archive = new ArchiveView(this.scene);
    this.character = new Character(
      cameraDepth / Math.hypot(cameraHeight, cameraDepth),
    );
    this.player = this.character.root;
    this.scene.add(this.player);
    this.blankPage = new BlankPageView(this.scene, this.player);
    this.tachadura = new TachaduraView(this.scene);
    const geos = [
      new T.IcosahedronGeometry(0.65, 0),
      new T.ConeGeometry(0.55, 1.3, 5),
      new T.OctahedronGeometry(0.75),
      new T.DodecahedronGeometry(0.85, 0),
      new T.IcosahedronGeometry(1.8, 1),
    ];
    for (const geo of geos)
      this.bodies.push(
        this.instances(
          geo,
          new T.MeshStandardMaterial({
            color: 0xffffff,
            emissive: 0x150d26,
            flatShading: true,
          }),
          C.enemyCap,
        ),
      );
    this.eyes = this.instances(
      new T.SphereGeometry(0.11, 5, 4),
      new T.MeshBasicMaterial({ color: 0xffffff }),
      C.enemyCap * 2,
    );
    const softShadow = shadowTexture();
    this.pickupView = new PickupView(this.scene, softShadow);
    this.shadows = this.instances(
      new T.PlaneGeometry(1.62, 1.37),
      new T.MeshBasicMaterial({
        map: softShadow,
        color: 0x3e2931,
        transparent: true,
        opacity: 0.43,
        depthWrite: false,
      }),
      C.enemyCap,
    );
    this.shots = this.instances(
      new T.IcosahedronGeometry(0.18, 0),
      new T.MeshBasicMaterial({ color: 0xffffff }),
      C.shotCap,
    );
    this.pickups = this.instances(
      new T.OctahedronGeometry(0.22),
      new T.MeshBasicMaterial({ color: 0xffffff }),
      C.pickupCap,
    );
    this.effects = this.instances(
      new T.RingGeometry(0.88, 1, 24),
      new T.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.7,
        side: T.DoubleSide,
        depthWrite: false,
      }),
      C.effectsCap,
    );
    this.cones = this.instances(
      new T.CircleGeometry(1, 24, -0.65, 1.3),
      new T.MeshBasicMaterial({
        color: 0xffbd65,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        side: T.DoubleSide,
      }),
      32,
    );
    this.orbit = this.instances(
      new T.IcosahedronGeometry(0.28),
      new T.MeshBasicMaterial({ color: 0xffb657 }),
      8,
    );
    window.addEventListener("resize", () => this.resize());
    this.resize();
  }
  instances<G extends T.BufferGeometry, M extends T.Material>(
    geo: G,
    mat: M,
    n: number,
  ) {
    const mesh = new T.InstancedMesh(geo, mat, n);
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }
  matrix(
    mesh: T.InstancedMesh,
    i: number,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = sx,
    sz = sx,
    rot = 0,
    flat = false,
  ) {
    this.dummy.position.set(x, y, z);
    this.dummy.scale.set(sx, sy, sz);
    this.dummy.rotation.set(
      flat ? -Math.PI / 2 : 0,
      flat ? 0 : rot,
      flat ? rot : 0,
    );
    this.dummy.updateMatrix();
    mesh.setMatrixAt(i, this.dummy.matrix);
  }
  paint(mesh: T.InstancedMesh, i: number, color: number) {
    this.color.setHex(color);
    mesh.setColorAt(i, this.color);
  }
  commit(mesh: T.InstancedMesh, count: number) {
    mesh.count = count;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  resize() {
    const w = Math.max(1, innerWidth);
    const h = Math.max(1, innerHeight);
    const aspect = w / h;
    // Leave room on either side to read and dodge attacks on narrow screens.
    const span = clamp(
      portraitHalfWidth / aspect,
      arenaHalfHeight,
      portraitMaxHalfHeight,
    );
    this.camera.left = -span * aspect;
    this.camera.right = span * aspect;
    this.camera.top = span;
    this.camera.bottom = -span;
    this.camera.near = 0.1;
    this.camera.far = 180;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.needsRedraw = true;
  }
  quality(low: boolean) {
    this.low = low;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, low ? 1 : 1.5));
    this.resize();
  }
  ritualPosition() {
    const p = this.ritualPoint.set(this.motion.x, .06, this.motion.z).project(this.camera);
    p.set((p.x + 1) * innerWidth / 2, (1 - p.y) * innerHeight / 2, 0);
    return p;
  }

  groundAt(clientX: number, clientY: number) {
    const bounds = this.renderer.domElement.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return undefined;
    this.aimScreen.set((clientX - bounds.left) / bounds.width * 2 - 1,
      1 - (clientY - bounds.top) / bounds.height * 2);
    this.aimRay.setFromCamera(this.aimScreen, this.camera);
    return this.aimRay.ray.intersectPlane(this.ground, this.aimPoint) ?? undefined;
  }

  draw(g: Game, alpha = 1, reveal = 1, aura = true, ritualFraming = 0) {
    const p = g.player,
      t = g.time;
    const garden = g.scenarioId === "jardin_de_tinta";
    const theater = g.scenarioId === "teatro_marionetas";
    // Leave headroom for the entire suspension rig, with a gradual return after defeat.
    const act = theater
      ? T.MathUtils.smoothstep(t, C.bossAt - descent.duracionSegundos - AI.bossAbsorption, C.bossAt - 1)
        * (g.fallenPuppet ? 1 - T.MathUtils.smoothstep(t - g.fallenPuppet.at, .4, 1.7) : 1)
      : 0;
    const zoom = theater ? .9 - .055 * act : garden ? .86 : 1;
    if (this.camera.zoom !== zoom) {
      this.camera.zoom = zoom;
      this.camera.updateProjectionMatrix();
    }
    const blend = sampleRenderMotion(g, alpha, this.motion);
    const { x, z, time } = this.motion;
    const dawnAmount = clamp((t - 440) / 40, 0, 1);
    this.renderer.setClearColor(
      this.color.copy(night).lerp(dawn, dawnAmount * 0.8),
    );
    (this.scene.fog as T.FogExp2).color.copy(this.color);
    this.sunlight.color
      .setHex(archivePalette.moon)
      .lerp(this.color.setHex(archivePalette.morning), dawnAmount);
    this.ambient.intensity = 1.7 + dawnAmount;
    (this.scene.fog as T.FogExp2).density = 0.01425;
    const reducedSpecials = this.low || this.reducedMotion.matches;
    this.character.update(p, time, reducedSpecials, this.motion, reveal);
    const casting = this.blankPage.draw(g.blankPage, time, reducedSpecials);
    const tachadura = this.tachadura.draw(g.abilities.tachadura, time, reducedSpecials);
    const narrative = this.narrative.draw(g.abilities.narrativeField, this.motion, time, reducedSpecials);
    this.specialAccents.draw(g, this.motion, reducedSpecials);
    this.character.showBody(!casting && p.characterId === "peregrino");
    this.character.illustrated.draw(
      p, this.motion, time, g.abilities, g.state !== "title", reducedSpecials, tachadura ?? narrative, reveal, g.rangedInk,
    );

    this.character.updateAura(
      p,
      time,
      aura && g.state !== "title" && reveal >= 1,
      reducedSpecials,
    );
    let shake = 0;
    if (!this.low && !this.reducedMotion.matches) {
      for (const cue of g.feedback.cues) {
        if (cue.kind === "impact") {
          if (Math.hypot(cue.x - x, cue.z - z) > 14) continue;
          const falloff = Math.max(0, 1 - (t - cue.at) / weaponFeedback.shakeDuration);
          shake = Math.max(shake, 0.17 * cue.amount * falloff ** 2);
          continue;
        }
        const strength =
          cue.kind === "boss"
            ? 0.28
            : cue.kind === "hurt"
              ? 0.12
              : cue.kind === "burst"
                ? 0.16
                : 0;
        shake = Math.max(
          shake,
          strength * Math.max(0, 1 - (t - cue.at) * 4) ** 2,
        );
      }
    }
    if (!reducedSpecials) {
      const cut = g.abilities.tachadura;
      const field = g.abilities.narrativeField;
      const cutAge = cut?.closed ? time - cut.started - tachaduraImpact : -1;
      const dropAge = field?.landed ? time - field.started - narrativeTuning.impactAt : -1;
      if (cutAge >= 0)
        shake = Math.max(shake, tachaduraTuning.shake * clamp(1 - cutAge / .19, 0, 1) ** 2);
      if (dropAge >= 0)
        shake = Math.max(shake, narrativeTuning.shake * clamp(1 - dropAge / .22, 0, 1) ** 2);
    }
    const offsetX = Math.sin(time * 76) * shake;
    const offsetZ = Math.cos(time * 67) * shake;
    const limitX = Math.max(
      0,
      archivePageWidth / 2 + archiveFringe - this.camera.right / zoom,
    );
    const limitZ = Math.max(
      0,
      archivePageDepth / 2 +
        archiveFringe -
        this.camera.top / (groundForeshortening * zoom),
    );
    // Leave space for the hat below the timer and the feet above the action bar.
    const halfDepth = this.camera.top / (groundForeshortening * zoom);
    const shortScreen = clamp((660 - innerHeight) / 210, 0, 1);
    const north = Math.max(limitZ, C.arena - 1 - halfDepth * (.36 - .21 * shortScreen));
    const south = Math.max(limitZ, C.arena - 1 - halfDepth * (.49 - .26 * shortScreen));
    const framing = ritualFraming * ritualFraming * (3 - 2 * ritualFraming);
    this.follow.sample(p, this.motion, reducedSpecials);
    const focusX = T.MathUtils.lerp(clamp(this.follow.x, -limitX, limitX), x, framing) + offsetX * (1 - framing);
    const ritualZ = z - this.camera.top * .28 / groundForeshortening;
    let focusZ = T.MathUtils.lerp(clamp(this.follow.z - (garden ? 2.35 : 0), -north, south), ritualZ, framing) + offsetZ * (1 - framing);
    if (theater) {
      const room = Math.max(0, stageDepth / 2 - halfDepth);
      const target = act ? g.bossSketch ?? g.enemies.find(e => e.kind === Kind.boss) ?? g.fallenPuppet : undefined;
      // Follow the midpoint of the fight gently, without tracking every lunge.
      const offset = target ? clamp(1.6 - .48 * (target.z - z), -4.2, 3.95) : 0;
      const dt = time - this.lastStageTime;
      const mix = dt < 0 || dt > .25 ? 1 : 1 - Math.exp(-dt * (reducedSpecials ? 2 : 4.5));
      this.stageOffset += (offset - this.stageOffset) * mix;
      this.lastStageTime = time;
      focusZ = clamp(focusZ - (3 + this.stageOffset * act) * (1 - framing), stageBounds.centerZ - room, stageBounds.centerZ + room);
    }
    this.groundView.x = focusX;
    this.groundView.z = focusZ;
    this.groundView.halfWidth = this.camera.right / zoom;
    this.groundView.halfDepth = halfDepth;
    this.camera.position.set(focusX, cameraHeight, focusZ + cameraDepth);
    this.camera.lookAt(focusX, 0, focusZ);
    this.camera.updateMatrixWorld();
    this.fusions.draw(g, this.camera, this.motion, this.low);
    this.advancedEffects.draw(g, this.motion, this.low, this.fusions.heldPositions);
    this.archive.draw(time, this.motion, g.bossEnteredAt, reducedSpecials, g.scenarioId);
    if (!g.bossSpawned && g.time >= C.bossAt - 8) {
      this.enemyView.prepareBoss(g.scenarioId);
      if (!theater) this.bossView.prepare(!garden);
    }
    this.bossView.begin(g.bossAttacks.cast, this.camera, reducedSpecials, g.bossAttacks.puppet.cast);
    this.enemyView.begin(this.camera, time);
    this.enemyView.sketch(g, this.camera, reducedSpecials);
    const counts = [0, 0, 0, 0, 0];
    let eye = 0,
      shadow = 0;
    const colors = [0x524d72, 0x745586, 0x65519c, 0x4d7274, 0x51406e];
    for (const e of g.enemies) {
      const ex = renderX(e, blend), ez = renderZ(e, blend);
      const visualScale = enemyVisualScale[e.kind];
      if (!theater || e.kind !== Kind.boss) this.matrix(
        this.shadows,
        shadow++,
        ex,
        0.035,
        ez,
        e.kind === Kind.boss ? 2.5 : (0.58 + e.radius * 0.65) * visualScale,
        e.kind === Kind.boss ? 2.2 : (0.64 + e.radius * 0.2) * visualScale,
        1,
        0,
        true,
      );
      if (e.page && this.bossView.page(e, this.camera, ex, ez)) continue;
      if (this.enemyView.body(e, g, this.camera, reducedSpecials, ex, ez, t - time)) continue;
      const kind = e.kind === Kind.recorte ? Kind.borron : e.kind;
      const i = counts[kind]++;
      const mesh = this.bodies[kind];
      const pulse = this.low ? 0 : Math.sin(t * (e.kind === 1 ? 12 : 7) + e.id);
      const recoil = this.low ? 0 : Math.min(1, e.flash / 0.16);
      const sy = (e.kind === 1 ? 1.1 : 1) * (1 + pulse * 0.055 - recoil * 0.17);
      const wide = 1 + recoil * 0.14 - pulse * 0.025;
      const bob = pulse * 0.045;
      const face = Math.atan2(p.x - e.x, p.z - e.z);
      const visualX = ex - Math.sin(face) * recoil * 0.17;
      const visualZ = ez - Math.cos(face) * recoil * 0.17;
      this.matrix(
        mesh,
        i,
        visualX,
        (e.kind === 4 ? 1.9 : 0.65) + bob,
        visualZ,
        (e.kind === 1 ? 0.65 : 1) * wide,
        sy,
        wide,
        face,
      );
      this.color.setHex(e.phase === 1 ? 0xb087a0 : colors[kind]);
      this.color.lerp(this.damageTint, Math.min(1, e.flash / 0.16) * 0.94);
      mesh.setColorAt(i, this.color);
      const size = e.kind === 4 ? 2.6 : e.kind === 3 ? 1.4 : 1;
      for (const side of [-1, 1]) {
        const dx =
            Math.sin(face) * 0.48 * size + Math.cos(face) * side * 0.2 * size,
          dz =
            Math.cos(face) * 0.48 * size - Math.sin(face) * side * 0.2 * size;
        this.matrix(
          this.eyes,
          eye,
          visualX + dx,
          (e.kind === 4 ? 2.3 : 0.88) + bob - recoil * 0.08,
          visualZ + dz,
          size,
        );
        this.paint(
          this.eyes,
          eye++,
          e.kind === 3 ? 0xffb45b : e.kind === 2 ? 0xe8acff : 0xff6f97,
        );
      }
    }
    this.bodies.forEach((m, i) => this.commit(m, counts[i]));
    this.commit(this.eyes, eye);
    this.commit(this.shadows, shadow);
    let plainShots = 0;
    g.shots.forEach((s) => {
      if (this.bossView.projectile(s, this.camera, blend)) return;
      if (s.ink || s.style === "ember-chain" || ((s.style === "errata" || s.style==="thorn") && this.enemyView.projectileReady(s.style==="thorn")))
        return;
      const i = plainShots++;
      this.matrix(this.shots, i, renderX(s, blend), 0.7, renderZ(s, blend), s.hostile ? 1.5 : 1);
      this.paint(this.shots, i, s.hostile ? 0xf5a6f1 : 0xffd886);
    });
    this.bossView.drops.commit();
    this.commit(this.shots, plainShots);
    let plainPickups = 0;
    this.pickupView.begin();
    for (const o of g.pickups) {
      if (o.kind === "manuscript") continue;
      if (this.pickupView.draw(o, this.camera, time, this.low, blend))
        continue;
      const i = plainPickups++;
      const hover = this.low ? 0 : Math.sin(t * 3 + o.x + o.z) * 0.06;
      this.matrix(this.pickups, i, renderX(o, blend), 0.28 + hover, renderZ(o, blend), 1, 1.3, 1, t * 0.5);
      this.paint(this.pickups, i, archivePalette.xp);
    }
    this.commit(this.pickups, plainPickups);
    this.pickupView.commit();
    let fx = 0,
      cone = 0;
    for (const e of g.effects) {
      if (e.kind === "trail" || e.kind === "ember-link" || (this.low && e.kind === "chain")) continue;
      if (e.kind === "cone" && cone < 32) {
        this.matrix(
          this.cones,
          cone++,
          e.x,
          0.1,
          e.z,
          e.radius,
          e.radius,
          e.radius,
          -e.angle,
          true,
        );
        continue;
      }
      const a = 1 - e.life / e.maxLife;
      const r =
        e.kind === "cone" ? e.radius * 0.7 : Math.max(0.2, e.radius * a);
      const x = e.x + (e.kind === "cone" ? Math.cos(e.angle) * r * 0.6 : 0),
        z = e.z + (e.kind === "cone" ? Math.sin(e.angle) * r * 0.6 : 0);
      this.matrix(this.effects, fx, x, 0.1, z, r, r, r, 0, true);
      this.paint(
        this.effects,
        fx++,
        e.kind === "paper-wave"
          ? 0xffe2cb
          : e.kind === "hit"
            ? 0xff7095
            : 0xffc17d,
      );
    }
    this.commit(this.effects, fx);
    this.commit(this.cones, cone);
    const range = 1 + (g.build.passives.range ?? 0) * P.range,
      n = g.build.weapons.orbit ?? 0,
      sun = g.build.evolved.includes("orbit");
    for (let i = 0; i < n && !sun; i++) {
      const a = time * 2.4 + (i / n) * Math.PI * 2;
      this.matrix(
        this.orbit,
        i,
        x + Math.cos(a) * W.orbit.radius * range,
        0.7,
        z + Math.sin(a) * W.orbit.radius * range,
        1,
      );
    }
    this.commit(this.orbit, sun ? 0 : n);
    if (!reducedSpecials) this.enemyView.defeats(g, this.camera, time);
    this.enemyView.hazards(g, this.camera, blend,reducedSpecials);
    this.enemyView.commit();
    this.ink.draw(g, this.camera, this.low, this.motion, blend);
    this.rangedInk.draw(
      g,
      this.camera,
      reducedSpecials,
      this.motion,
      blend,
    );
    this.relicView.draw(g,this.character,this.camera,reducedSpecials);
    this.feedback.draw(g, this.camera, this.low, blend, time);
    this.renderer.render(this.scene, this.camera);
    this.needsRedraw = false;
  }
}
