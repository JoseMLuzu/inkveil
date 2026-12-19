import { GardenState } from "./garden-combat";
import { GardenKind, gardenRules } from "./garden-config";
import { RelicCombat } from "./relic-combat";
import { combine, relicCards, rank, relicFusionRank, recipes, canCombine } from "./relics";
import { BossAttacks } from "./boss-attacks";
import { bossRules } from "./boss-config";
import { Cartography, routeTarget } from "./cartography";
import { scenarios, type ScenarioId } from "./archive-layout";
import { attackIntervalScale, passiveValue } from "./passive-config";
import {
  updatePaint,
  updateInkStatuses,
  queueSpread,
  type PaintStrip,
  type InkLink,
  type InfectionEvent,
} from "./ink-status";
import { FusionCombat } from "./fusion-combat";
import { fusionLevel, fusionRecipes, type FusionId } from "./fusion-config";
import { VitalInk } from "./vital-ink";
import { Kind, playerHitProtection } from "./enemy-clips";
import { updateEnemyHazards } from "./enemy-attacks";
import { CombatFeedback } from "./feedback";
import { Legacy, economy, type Upgrade } from "./legacy";
import { C, dist } from "./config";
import { updateBlankPage, type BlankPage } from "./blank-page";
import { startingBuild } from "./practice";
import { characters, ultimateCharge, ultimateKillCharge, type CharacterId } from "./character-config";
import type { GroundView, InkSource } from "./boss-motion";
import { PlayerAbilities, type Point } from "./player-abilities";
import { makePlayer, updatePlayer } from "./player";
import {
  newBuild,
  chooseCards,
  fuse,
  fusionCards,
  applyUpgrade,
  xpNeeded,
  type Card,
  type WeaponId,
} from "./progression";
import { updateInkWeapons, type InkCast, type InkImpact } from "./ink-combat";
import type { PistolAim, PistolFlash } from "./pistol-pose";
import { isInkWeapon, kusarigama, type CastWeaponId } from "./ink-config";
import { updateKusarigama } from "./kusarigama";
import { RangedInk } from "./ranged-ink";
import { SpatialGrid } from "./grid";
import { updateWeapons, updateShots } from "./combat";
import { updateHordes, updateEnemies } from "./enemies";
import type { State, Enemy, Shot, Pickup, Effect, InkHazard } from "./types";
export class Game {
  scenarioId: ScenarioId = "archivo_olvidado";
  get scenario() { return scenarios[this.scenarioId]; }

  build = newBuild();
  manuscript = false;
  fusionReveal?: FusionId;
  private fusionPrompt = false;
  readonly fusionCombat = new FusionCombat();
  level = 1;
  xp = 0;
  pending = 0;
  cards: Card[] = [];
  choiceToken = 0;
  history: string[] = [];
  state: State = "title";
  time = 0;
  kills = 0;
  player = makePlayer();
  route = new Cartography();
  readonly abilities = new PlayerAbilities();
  get character() {
    return characters[this.player.characterId];
  }
  garden = new GardenState();
  relic = new RelicCombat();
  stat(id: "range"|"knockback"|"persistence"|"critical") {
    return passiveValue(this.build.passives,id) + this.legacy.bonus(id)/100;
  }
  get weaponIntervalScale() {
    return attackIntervalScale(this.build.passives) * (1 - this.legacy.bonus("haste") / 100) / this.character.attackSpeed;
  }
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  pickups: Pickup[] = [];
  effects: Effect[] = [];
  practice = "";
  inkCasts: Partial<Record<CastWeaponId, InkCast>> = {};
  inkReady: Partial<Record<CastWeaponId, number>> = {};
  inkImpacts: InkImpact[] = [];
  rangedInk = new RangedInk();
  kusarigamaAngle = 0;
  previousKusarigamaAngle = 0;
  paint: PaintStrip[] = [];
  infectionEvents: InfectionEvent[] = [];
  inkLinks: InkLink[] = [];
  readonly vitalInk = new VitalInk();
  pistolAim?: PistolAim;
  pistolFlashes: [PistolFlash?, PistolFlash?] = [];
  inkHazards: InkHazard[] = [];
  puddleContact = 0;
  bleedSource?: number;
  bleedTicks = 0;
  bleedAt = 0;
  readonly previousPlayer = { x: 0, z: 0 };
  readonly feedback = new CombatFeedback();
  enemyPool: Enemy[] = [];
  shotPool: Shot[] = [];
  grid = new SpatialGrid();
  spawn = 0;
  attack = 0;
  coneTimer = 0;
  orbitTimer = 0;
  trailTimer = 0;
  id = 0;
  burstCooldown = 0;
  ultimateCharge: number = 0;
  bossSpawned = false;
  bossSketch?: Point & { sources?: InkSource[] };
  bossEnteredAt: number | undefined;
  fallenPuppet?: Point & { at: number; facing: number };
  bossDead = false;
  bossPattern = 0;
  bossAttacks = new BossAttacks();
  hitSerial = 0;
  blankPage?: BlankPage;
  coins = 0;
  constructor(public rng = Math.random, readonly legacy = new Legacy()) {}

  buyUpgrade(id: Upgrade) {
    return (this.state === "title" || this.state === "lost" || this.state === "won") && this.legacy.buy(id);
  }

  private finish(outcome: "won" | "lost") {
    this.state = outcome;
    if (this.practice) return;
    if (outcome === "won") this.coins += this.relic.coins(this, economy.victory);
    this.coins = Math.round(this.coins);
    this.legacy.credit(this.coins);
  }

  restart(starter?: WeaponId, characterId: CharacterId = this.player.characterId, scenarioId = this.scenarioId) {
    this.scenarioId = scenarioId;
    const defaultStarter = characters[characterId].starter;
    this.build = startingBuild(starter && isInkWeapon(starter) ? starter : defaultStarter, this.practice);
    this.manuscript = false;
    this.fusionReveal = undefined;
    this.fusionPrompt = false;
    this.clearPlayerInk();
    this.clearEnemyHazards();
    this.feedback.clear();
    this.level = 1;
    this.xp = 0;
    this.pending = 0;
    this.cards = [];
    this.history = [];
    this.choiceToken++;
    this.time = 0;
    this.kills = 0;
    this.coins = 0;
    this.player = makePlayer(characterId);
    this.player.maxHp += this.legacy.bonus("vitality");
    this.player.hp = this.player.maxHp;
    this.player.damageBonus += this.legacy.bonus("damage") / 100;
    this.player.movementBonus += this.legacy.bonus("movement") / 100;
    this.player.magnetBonus += this.legacy.bonus("magnet") / 100;
    this.ultimateCharge = this.character.special.type === "ultimate" ? ultimateCharge.initial : 0;
    this.previousPlayer.x = this.player.x = this.scenario.spawn.x;
    this.previousPlayer.z = this.player.z = this.scenario.spawn.z;
    this.enemyPool.push(...this.enemies);
    this.shotPool.push(...this.shots);
    this.enemies = [];
    this.shots = [];
    this.pickups = [];
    this.effects = [];
    this.grid.rebuild([]);
    this.spawn = 0;
    this.attack = 0;
    this.coneTimer = 0;
    this.orbitTimer = 0;
    this.trailTimer = 0;
    this.bossSpawned = false;
    this.bossSketch = undefined;
    this.bossEnteredAt = undefined;
    this.fallenPuppet = undefined;
    this.bossDead = false;
    this.bossPattern = 0;
    this.state = "playing";
  }
  addInkImpact(
    weapon: InkImpact["weapon"],
    x: number,
    z: number,
    angle: number,
    radius: number,
    duration: number,
    lead = 0,
  ) {
    if (weapon === "kusarigama") {
      let count = 0;
      for (let i = this.inkImpacts.length - 1; i >= 0; i--) {
        if (
          this.inkImpacts[i].weapon === weapon &&
          ++count === kusarigama.cutCap
        ) {
          this.inkImpacts.splice(i, 1);
          break;
        }
      }
    }
    if (this.inkImpacts.length >= 128) this.inkImpacts.shift();
    this.inkImpacts.push({
      weapon,
      x,
      z,
      angle,
      radius,
      starts: this.time - lead,
      ends: this.time + duration,
    });
  }
  effect(
    kind: Effect["kind"],
    x: number,
    z: number,
    radius: number,
    life: number,
    angle = 0,
  ) {
    if (this.effects.length < C.effectsCap)
      this.effects.push({ x, z, radius, life, maxLife: life, kind, angle });
  }
  private clearAbilityState() {
    this.garden = new GardenState();
    this.relic = new RelicCombat();
    this.bossAttacks = new BossAttacks();
    this.abilities.reset();
    this.route = new Cartography();
    this.blankPage = undefined;
    this.burstCooldown = this.player.invincible = 0;
  }
  leaveRun() {
    this.clearAbilityState();
    this.state = "title";
  }
  canBurst() {
    return this.state === "playing" && this.burstReady();
  }
  burstReady() {
    if (this.player.hp <= 0 || this.abilities.dashActive(this.time))
      return false;
    const special = this.character.special;
    if (special.type === "ultimate")
      return this.ultimateCharge >= ultimateCharge.max && !this.abilities.tachadura && !this.abilities.narrativeField
        && !this.route.cast && (this.player.characterId !== "el_cartografo" || !!routeTarget(this));
    return this.burstCooldown <= 1e-7;
  }
  dash(axis?: Point) {
    if (!this.abilities.activateDash(this, axis)) return false;
    this.feedback.special("dash", this.time);
    this.relic.dash(this);
    return true;
  }
  private clearPlayerInk() {
    this.clearAbilityState();
    this.fusionCombat.clear();
    this.kusarigamaAngle = 0;
    this.previousKusarigamaAngle = 0;
    this.inkCasts = {};
    this.inkReady = {};
    this.inkImpacts = [];
    this.rangedInk = new RangedInk();
    this.paint = [];
    this.infectionEvents = [];
    this.inkLinks = [];
    this.vitalInk.reset();
    this.pistolAim = undefined;
    this.pistolFlashes = [];
  }
  private clearEnemyHazards() {
    this.inkHazards = [];
    this.bleedSource = undefined;
    this.puddleContact = this.bleedTicks = this.bleedAt = 0;
  }
  takeDamage(amount: number, periodic = false, source?: Enemy) {
    if (this.player.hp <= 0 || this.abilities.invulnerable(this.time) || (!periodic && this.player.invincible > 0))
      return false;
    this.player.hp -= this.relic.absorb(this, amount, source);
    if (this.player.hp === 0) this.abilities.narrativeField = undefined;
    if (!periodic) this.player.invincible = this.bossSpawned && !this.bossDead ? bossRules.protection : this.scenarioId==="jardin_de_tinta" ? gardenRules.protection : playerHitProtection;
    this.hitSerial++;
    this.feedback.emit("hurt", this.player.x, this.player.z, this.time);
    this.effect("hit", this.player.x, this.player.z, 1, 0.3);
    return true;
  }
  burst(aim?: Point) {
    if (!this.canBurst()) return false;
    const special = this.character.special;
    if (special.type === "ultimate") {
      this.ultimateCharge = 0;
      const range = 1 + this.stat("range");
      const damage = 1 + passiveValue(this.build.passives, "damage");
      if (this.player.characterId === "el_cartografo") {
        this.route.activate(this, routeTarget(this)!, range, damage);
      } else if (this.player.characterId === "el_borrado") {
        this.feedback.special("ink-gather", this.time);
        this.abilities.activateTachadura(this, aim, range, damage);
      } else {
        this.feedback.special("quill-write", this.time);
        this.abilities.activateNarrative(this, range, damage);
      }
      return true;
    }
    this.burstCooldown = special.cooldown;
    this.feedback.special("page-gather", this.time);
    this.blankPage = {
      erased: [],
      x: this.player.x,
      z: this.player.z,
      started: this.time,
      hits: new Set(),
      announced: false,
      pushScale: 1 + this.stat("knockback"),
    };
    this.player.invincible = Math.max(this.player.invincible, 0.6);
    return true;
  }
  gainXp(amount: number) {
    this.xp += amount;
    while (this.xp >= xpNeeded(this.level)) {
      this.xp -= xpNeeded(this.level);
      this.level++;
      this.pending++;
    }
    if (this.pending > 0 && this.state !== "cards") this.offer();
  }
  offer() {
    this.cards = chooseCards(
      this.build,
      this.player.hp,
      this.player.maxHp,
      this.rng,
      this.player.characterId,
    );
    this.choiceToken++;
    this.state = "cards";
  }
  openFusion() {
    if (this.state !== "playing") return false;
    const cards = [...relicCards(this.build, true), ...(this.manuscript ? fusionCards(this.build) : [])];
    if (!cards.length) return false;
    this.cards = cards;
    this.choiceToken++;
    this.state = "fusion";
    return true;
  }
  closeFusion() {
    if (this.state !== "fusion") return false;
    this.cards = [];
    this.choiceToken++;
    this.state = "playing";
    if (this.pending > 0) this.offer();
    return true;
  }
  private chooseFusion(index: number) {
    const card = this.cards[index];
    if (card?.relic !== undefined && combine(this.build,card.relic)) {
      this.relic.equip(this,card.relic);
      this.history.push(card.name);
      return this.closeFusion();
    }
    if (!this.manuscript || !card?.fusion || !fuse(this.build, card.fusion))
      return false;
    this.manuscript = false;
    this.history.push(card.name);
    for (const base of fusionRecipes[card.fusion].pair) {
      if (base === "bow") {
        this.rangedInk.bow = undefined;
        this.rangedInk.bowReady = 0;
        this.rangedInk.arrows = [];
        this.rangedInk.echoes = [];
      } else if (base === "disc") {
        this.rangedInk.discReady = 0;
        this.rangedInk.discs = [];
      } else if (base !== "kusarigama") {
        delete this.inkCasts[base];
        delete this.inkReady[base];
      }
    }
    this.cards = [];
    this.choiceToken++;
    this.fusionReveal = card.fusion;
    this.state = "fusion-reveal";
    return true;
  }
  finishFusion() {
    if (this.state !== "fusion-reveal" || !this.fusionReveal) return false;
    this.fusionCombat.prime(this.fusionReveal);
    this.fusionReveal = undefined;
    this.state = "playing";
    if (this.pending > 0) this.offer();
    return true;
  }
  choose(index: number, token: number) {
    if (token !== this.choiceToken) return false;
    if (this.state === "fusion") return this.chooseFusion(index);
    if (this.state !== "cards") return false;
    const c = this.cards[index];
    const previousVitality = passiveValue(this.build.passives, "vitality");
    if (
      !c ||
      !applyUpgrade(this.build, c.id, this.player.characterId)
    )
      return false;
    this.choiceToken++;
    this.history.push(c.name);
    if (c.relic !== undefined) {
      this.relic.equip(this,c.relic);
      const part = c.relic;
      this.fusionPrompt ||= rank(this.build, part) === relicFusionRank &&
        recipes.some(r => r.receta!.includes(part) && canCombine(this.build, r.id));
    }
    if (c.id === "vitality") {
      const gain = passiveValue(this.build.passives, "vitality") - previousVitality;
      this.player.maxHp += gain;
      if (this.player.hp > 0) this.player.hp = Math.min(this.player.maxHp, this.player.hp + gain);
    }
    if (c.id === "heal") {
      if (this.player.hp >= this.player.maxHp) this.player.maxHp += 5;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 35);
    }
    if (c.id === "growth2") {
      this.player.maxHp += 8;
      this.player.hp += 8;
    }
    if (c.id === "growth") {
      this.player.maxHp += 5;
      this.player.hp += 5;
    }
    this.pending--;
    this.cards = [];
    this.fusionPrompt ||= this.manuscript && this.build.weapons[c.id as WeaponId] === fusionLevel;
    this.state = "playing";
    if (this.fusionPrompt && (!this.pending || c.completes)) {
      this.fusionPrompt = false;
      if (this.openFusion()) return true;
    }
    if (this.pending > 0) this.offer();
    return true;
  }
  step(dt: number, axis: Point, view?: GroundView) {
    if (this.state !== "playing") return;
    this.time += dt;
    this.feedback.expire(this.time);
    const p = this.player;
    this.previousKusarigamaAngle = this.kusarigamaAngle;
    this.previousPlayer.x = p.x;
    this.previousPlayer.z = p.z;
    const movementLocked = this.abilities.advanceMovement(this, dt);
    const speed = this.garden.slow * this.character.movement * p.movementBonus * (1 + passiveValue(this.build.passives, "movement"));
    updatePlayer(p, dt, axis, speed, movementLocked, this.scenario.obstacles);
    if (!movementLocked) this.abilities.remember(p.x - this.previousPlayer.x, p.z - this.previousPlayer.z);
    this.burstCooldown = Math.max(0, this.burstCooldown - dt);
    this.effects = this.effects.filter((e) => {
      e.life -= dt;
      return e.life > 0;
    });
    updateHordes(this, dt, view);
    this.relic.tick(this);
    updatePaint(this);
    updateEnemies(this, dt, this.previousPlayer);
    this.garden.update(this);
    updateEnemyHazards(this, dt);
    const waveRadius = updateBlankPage(this, dt);
    this.grid.rebuild(this.enemies);
    this.relic.release(this);
    updateWeapons(this, dt, axis.x !== 0 || axis.z !== 0);
    updateInkWeapons(this, dt);
    updateKusarigama(this, dt, this.previousPlayer);
    this.fusionCombat.update(this);
    this.rangedInk.update(this, dt);
    updateShots(this, dt, this.previousPlayer, waveRadius);
    this.route.update(this);
    this.abilities.resolve(this, dt);
    updateInkStatuses(this);
    this.enemies = this.enemies.filter((e) => {
      if (e.hp > 0) return true;
      if(e.spent){this.enemyPool.push(e);return false;}
      this.kills++;
      this.relic.kill(this,e);
      const vitality = this.legacy.bonus("vitalInk") || this.build.passives.vitalInk;
      const healed = vitality && this.vitalInk.onKill(p,vitality);
      if (healed) this.feedback.emit("heal", p.x, p.z, this.time, healed);
      queueSpread(this, e, false);
      const death = this.feedback.emit(
        e.kind === Kind.boss ? "boss" : "death",
        e.x,
        e.z,
        this.time,
      );
      // Keep only pose data: the enemy itself can return to the pool immediately.
      if (e.kind !== Kind.boss && !e.page) death.defeated = { kind: e.kind, facing: e.facing, walk: e.walk };
      if (e.kind === Kind.boss) {
        if (this.scenarioId === "teatro_marionetas")
          this.fallenPuppet = { x: e.x, z: e.z, at: this.time, facing: e.facing };
        this.bossDead = true;
        this.bossAttacks = new BossAttacks();
        this.shots = this.shots.filter(s => s.style !== "ivory" && s.style !== "crimson");
      }
      const elite=e.kind===Kind.recorte || e.kind===GardenKind.scarecrow;
      if (elite && !this.manuscript && !this.pickups.some((o) => o.kind === "manuscript"))
        this.drop(e.x - 0.4, e.z, "manuscript", 1);
      this.drop(
        e.x,
        e.z,
        "xp",
        e.kind === Kind.boss
          ? 150
          : elite
            ? 22
            : e.kind === Kind.devorador || e.kind===GardenKind.bud
              ? 12
              : 5,
      );
      if (this.character.special.type === "ultimate" && !e.ultimateKill)
        this.ultimateCharge = Math.min(ultimateCharge.max, this.ultimateCharge + ultimateKillCharge(this.time));
      if (e.kind === Kind.boss || this.rng() < economy.chance)
        this.drop(e.x + 0.4, e.z, "coin", e.kind === Kind.boss ? economy.bossCoin : economy.coin);
      this.enemyPool.push(e);
      return false;
    });
    let gained = 0;
    let collectedCoin = false;
    let collectedManuscript = false;
    const pickupRange = 1.5 * p.magnetBonus * (1 + passiveValue(this.build.passives, "magnet"));
    this.pickups = this.pickups.filter((o) => {
      o.previousX = o.x;
      o.previousZ = o.z;
      const d = dist(o, p);
      if (d < (o.kind === "manuscript" ? 1.5 : pickupRange) && d > 0.6) {
        const speed = (10 * dt) / d;
        o.x += (p.x - o.x) * Math.min(1, speed);
        o.z += (p.z - o.z) * Math.min(1, speed);
      }
      if (d < 0.7) {
        if (o.kind === "xp") gained += o.value;
        else if (o.kind === "manuscript") this.manuscript = collectedManuscript = true;
        else {
          this.relic.collectCoin(this, o.value, o);
          collectedCoin = true;
        }
        return false;
      }
      return true;
    });
    if (gained || collectedCoin || collectedManuscript)
      this.feedback.emit("pickup", p.x, p.z, this.time, collectedCoin ? 1 : 0);
    // Show the results before processing a queued choice.
    if (p.hp <= 0) {
      p.hp = 0;
      this.bossSketch = undefined;
      this.bossAttacks = new BossAttacks();
      this.clearEnemyHazards();
      this.clearPlayerInk();
      for (const enemy of this.enemies) {
        enemy.attack = undefined;
        enemy.ink = undefined;
      }
      this.shots = this.shots.filter((shot) => !shot.hostile);
      this.finish("lost");
      return;
    }
    if (this.time >= C.duration && this.bossDead) {
      this.rangedInk = new RangedInk();
      this.fusionCombat.clear();
      this.clearAbilityState();
      this.finish("won");
      return;
    }
    if (gained) this.gainXp(gained);
    if (collectedManuscript) {
      if (this.pending > 0) this.fusionPrompt = true;
      else this.openFusion();
    }
  }
  drop(x: number, z: number, kind: Pickup["kind"], value: number) {
    if (this.pickups.length < C.pickupCap)
      this.pickups.push({ x, z, kind, value });
    else if (kind === "manuscript") {
      // Make room at the pickup cap while retaining the loot value.
      const found = new Map<Pickup["kind"], Pickup>();
      const index = this.pickups.findIndex((pickup) => {
        if (pickup.kind === "manuscript") return false;
        const copy = found.get(pickup.kind);
        if (copy) {
          copy.value += pickup.value;
          return true;
        }
        found.set(pickup.kind, pickup);
        return false;
      });
      if (index >= 0) this.pickups[index] = { x, z, kind, value };
    } else {
      let closest: Pickup | undefined;
      let d = Infinity;
      for (const o of this.pickups)
        if (o.kind === kind) {
          const n = Math.hypot(o.x - x, o.z - z);
          if (n < d) {
            d = n;
            closest = o;
          }
        }
      if (closest) {
        closest.value += value;
      }
    }
  }
}
