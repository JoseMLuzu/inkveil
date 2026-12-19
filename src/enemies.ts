import { stageRules } from "./puppet-combat";
import { GardenKind as K, gardenEntry, gardenRules } from "./garden-config";
import { gardenWave, gardenAction } from "./garden-combat";
import { entranceDuration, advanceBossWalk, bossStride, sketchSite, type GroundView, type InkSource } from "./boss-motion";
import { C, W, AI, clamp, dist } from "./config";
import type { Game } from "./model";
import type { Enemy } from "./types";
import { bossRules } from "./boss-config";
import type { Point } from "./player-abilities";
import { narrativeDuring, enemyTravelTime } from "./narrative-pause";
import { Kind, enemySpecs, enemyTuning } from "./enemy-clips";
import { advanceAttack, beginAttack, canBeginAttack } from "./enemy-attacks";
import { type Obstacles, clearOfStacks, moveAroundStacks } from "./archive-layout";
export function spawnEnemy(g: Game, kind: number, page?: Point, gardenSite?: Point) {
  // Reserve three birth slots per live bud until the spent shell is recycled.
  const buds=g.scenarioId==="jardin_de_tinta" ? g.enemies.filter(e=>e.kind===K.bud && e.hp>0).length : 0;
  if (g.enemies.length + (buds+(kind===K.bud?1:0))*3 >= C.enemyCap) return;
  const spec = enemySpecs[kind];
  const plant=gardenEntry(kind);
  if(kind===K.bud && buds>=gardenRules.maxBuds)return;
  const site = kind === Kind.boss ? g.bossSketch : gardenSite ?? page;
  let x = site?.x ?? 0, z = site?.z ?? 0;
  for (let attempt = 0; !site && attempt < 32; attempt++) {
    const a = g.rng() * Math.PI * 2 + attempt * 2.399963;
    const anchored=kind===K.bud||kind===K.scarecrow;
    const r = anchored ? 4.8+g.rng()*2.5 : AI.spawnBaseDistance + g.rng() * 5;
    x = clamp(g.player.x + Math.cos(a) * r, -22, 22);
    const depth = (g.scenario.obstacles as Obstacles).halfDepth ?? 22;
    z = clamp(g.player.z + Math.sin(a) * r, -depth, depth);
    if (
      Math.hypot(x - g.player.x, z - g.player.z) >= (anchored?4.5:AI.spawnMinDistance) &&
      clearOfStacks(x, z, spec.radius, g.scenario.obstacles)
    )
      break;
    if (attempt === 31) return;
  }
  const hp = plant ? spec.hp : page ? bossRules.pageHp : spec.hp * (kind === Kind.boss ? 1 : 1 + g.time / AI.hpGrowthTime);
  const e = g.enemyPool.pop() ?? ({} as Enemy);
  Object.assign(e, {
    id: ++g.id,
    previousX: x,
    previousZ: z,
    x,
    z,
    hp,
    maxHp: hp,
    speed: plant ? spec.speed : spec.speed * (1 + g.time / AI.speedGrowthTime),
    radius: spec.radius,
    kind,
    spent: false,
    timer: plant ? 0 : kind === Kind.boss ? 3 : 1 + g.rng() * 2,
    phase: 0,
    dx: 0,
    dz: 0,
    flash: 0,
    contact: 0,
    attack: undefined,
    ink: undefined,
    inkSlow: 0,
    slowImmune: undefined,
    page: !!page,
    ultimateKill: undefined,
    facing: g.player.x >= x ? 1 : -1,
    walk: g.rng() * 0.84,
  });
  if (kind === Kind.boss) e.walk = 0;
  g.enemies.push(e);
}
// Save poses, never pooled combat objects. The quill earns no kills or drops.
function absorbHorde(g: Game, view?: GroundView) {
  const sources: InkSource[] = [];
  g.enemies = g.enemies.filter(e => {
    if (e.hp <= 0 || e.kind === Kind.boss) return true;
    if (view && (Math.abs(e.x - view.x) > view.halfWidth + e.radius ||
                 Math.abs(e.z - view.z) > view.halfDepth + e.radius)) {
      if(g.scenarioId!=="jardin_de_tinta")return true;
      g.enemyPool.push(e);
      return false;
    }
    const { id, kind, x, z, facing, walk } = e;
    sources.push({ id, kind, x, z, facing, walk });
    g.enemyPool.push(e);
    return false;
  });
  return sources;
}

export function updateHordes(g: Game, dt: number, view?: GroundView) {
  const drawAt = C.bossAt - entranceDuration(g.scenarioId);
  if (!g.bossSpawned && !g.bossSketch && g.time >= drawAt - AI.bossAbsorption) {
    const site = sketchSite(g.player, enemySpecs[Kind.boss].radius, g.scenario.obstacles);
    if (site) {
      g.bossSketch = { ...site, sources: absorbHorde(g, view) };
      if(g.scenarioId==="jardin_de_tinta"){
        g.garden.trails.length=0;
        g.garden.slow=1;
        g.shots=g.shots.filter(s=>s.style!=="thorn");
      }
      g.feedback.special("summon", g.time);
    }
  }
  if (g.bossSketch && g.time < C.bossAt) return;
  if (!g.bossSpawned && g.time >= C.bossAt) {
    spawnEnemy(g, Kind.boss);
    if (g.enemies.some((e) => e.kind === Kind.boss)) {
      g.bossSpawned = true;
      g.bossEnteredAt = g.time;
      g.bossSketch = undefined;
      g.feedback.special("entrance", g.time);
    }
  }
  const garden=g.scenarioId==="jardin_de_tinta";
  if(garden && g.bossSpawned && !g.bossDead)return;
  g.spawn -= dt;
  if (g.spawn <= 0) {
    const attraction =
      C.hordeAttraction *
      (g.build.evolved.includes("orbit") ? W.orbit.hordeMultiplier : 1);
    g.spawn = Math.max(0.14, 1 / (1 + g.time / 90)) / attraction;
    let kind = 0;
    const r = g.rng();
    if(garden){
      spawnEnemy(g,gardenWave(g,r));
      return;
    }
    if (g.time > enemyTuning.tachon.from && r < 0.23) kind = 1;
    if (g.time > enemyTuning.errata.from && r > 0.65) kind = 2;
    if (g.time > enemyTuning.devorador.from && r > 0.88) kind = Kind.devorador;
    if (g.time > enemyTuning.recorte.from && r > 0.5 && r < 0.6) kind = Kind.recorte;
    spawnEnemy(g, kind);
  }
}
export function updateEnemies(
  g: Game,
  dt: number,
  previousPlayer: { x: number; z: number } = g.player,
) {
  const p = g.player;
  const hatch = (point:Point) => spawnEnemy(g,K.blot,undefined,point);
  const field = narrativeDuring(g.abilities.narrativeField, g.time - dt, dt);
  for (const e of g.enemies) {
    if (e.hp <= 0) continue;
    e.previousX = e.x;
    e.previousZ = e.z;
    const pace = g.relic.speed(g,e);
    if (!pace) continue;
    e.timer -= dt;
    e.contact = Math.max(0, e.contact - dt);
    e.flash = Math.max(0, e.flash - dt);
    const aim = e.kind === Kind.boss ? p : g.relic.decoy ?? p;
    const plant=gardenEntry(e.kind);
    if (plant && gardenAction(g,e,dt,previousPlayer,aim,hatch)) continue;
    if (e.attack) {
      advanceAttack(g, e, dt, previousPlayer);
      continue;
    }
    const d = dist(e, aim);
    if (!plant && canBeginAttack(e, d)) {
      const side = aim.x - e.x;
      if (Math.abs(side) > 0.08) e.facing = Math.sign(side);
      if (e.kind === Kind.tachon || e.kind === Kind.recorte) g.feedback.special("warning", g.time);
      beginAttack(e, aim);
      continue;
    }
    let tx = aim.x,
      tz = aim.z,
      move = 1;
    if(e.kind===K.graft)move=d<gardenRules.standOff-.45?-1:d>gardenRules.standOff+.45?1:0;
    if(e.kind===K.scarecrow)move=gardenRules.chase;
    if (e.kind === Kind.errata) {
      const keepAway = enemyTuning.errata.keepAway;
      move = d < keepAway - 1 ? -1 : d > keepAway + 1 ? 1 : 0;
    }
    if (e.kind === Kind.devorador && aim===p) {
      let best = AI.eaterRange;
      let target = -1;
      for (let i = 0; i < g.pickups.length; i++) {
        const coin = g.pickups[i];
        if (coin.kind !== "coin") continue;
        const distance = dist(e, coin);
        if (distance < best) {
          best = distance;
          target = i;
          tx = coin.x;
          tz = coin.z;
        }
      }
      if (target >= 0 && best < e.radius + 0.25) {
        g.pickups.splice(target, 1);
        e.hp = Math.min(e.maxHp, e.hp + 15);
        g.effect("hit", e.x, e.z, 1, 0.3);
      }
    }
    if (e.kind === Kind.boss) {
      if (g.bossAttacks.update(g, e, dt, point => spawnEnemy(g, Kind.borron, point))) continue;
      const stride = bossStride(g.scenarioId, d, g.bossAttacks.cast ? AI.bossCooldown - .5 : e.timer, g.bossPattern);
      if (g.bossAttacks.puppet.loose) {
        stride.forward = clamp((d - 2.3) * .75, -.5, 1);
        stride.side *= .42;
        stride.pace = stageRules.chaseSpeed;
      }
      const rx = d < .001 ? -e.facing : p.x - e.x, rz = p.z - e.z;
      tx = e.x + rx * stride.forward - rz * stride.side;
      tz = e.z + rz * stride.forward + rx * stride.side;
      move = stride.pace;
    }
    const targetD = Math.hypot(tx - e.x, tz - e.z) || 1;
    const speed = e.speed * move * pace;
    const dx = (tx - e.x) / targetD;
    const dz = (tz - e.z) / targetD;
    const step = speed * enemyTravelTime(field, e, dx * speed, dz * speed, dt, g.time - dt);
    moveAroundStacks(e, dx * step, dz * step, e.radius, C.arena - 0.5, true, g.scenario.obstacles);
    const facingX = e.kind === K.graft || e.kind === Kind.errata || e.kind === Kind.boss ? aim.x - e.x : dx * move;
    if (Math.abs(facingX) > 0.08) e.facing = Math.sign(facingX);
    if (e.kind === Kind.boss) {
      advanceBossWalk(e, dt);
      if (g.scenarioId === "teatro_marionetas") {
        g.bossAttacks.puppet.travel(g, e);
        // Recover on the move without stacking contact damage on top of the attack.
        if (g.bossAttacks.puppet.pursuing) continue;
      }
    } else if (move || e.kind === Kind.errata || e.kind===K.graft) e.walk += dt;
    const bodyDamage = enemySpecs[e.kind].contact;
    if (e.kind === Kind.boss && g.bossEnteredAt !== undefined && g.time - g.bossEnteredAt < AI.bossContactGrace) continue;
    if (bodyDamage && dist(e, p) < e.radius + 0.45) g.takeDamage(bodyDamage,false,e);
  }
}
