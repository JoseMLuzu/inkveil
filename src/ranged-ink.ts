import { horizon } from "./cartography";
import { passiveValue } from "./passive-config";
import { secondaryHit, hurt, nearest, sweptEnemyContact } from "./combat";
import { C, clamp, dist } from "./config";
import type { Game } from "./model";
import { weaponPower } from "./player";
import { rangedInkWeapons as weapons } from "./ranged-ink-config";
import type { Enemy } from "./types";
import {
  rangedImpactTuning,
  type RangedImpact,
  type RangedImpactKind,
} from "./ranged-ink-impact";

type Point = { x: number; z: number };

type Arrow = Point & {
  from: Point;
  previous: Point;
  angle: number;
  distance: number;
  remaining: number;
  damage: number;
  criticalChance: number;
  level: number;
  width: number;
  pierce: number;
  hits: Set<number>;
};

type BowCast = {
  starts: number;
  level: number;
  sizeScale: number;
  criticalChance: number;
  damageScale: number;
  target: number;
  angle: number;
  shots: number;
  muzzleReach: number;
  echo?: BowEcho;
  copies?: import("./relic-combat").Echo[];
};

type BowEcho = {
  at: number;
  ends: number;
  fired: boolean;
  damage: number;
  criticalChance: number;
  width: number;
  tracks: Arrow[];
};

type Disc = Point & {
  from: Point;
  to: Point;
  previous: Point;
  level: number;
  radius: number;
  damage: number;
  criticalChance: number;
  rest: number;
  stage: "out" | "spin" | "return";
  starts: number;
  ends: number;
  returnUntil: number;
  target?: number;
  waypoints: number[];
  bend: number;
  spin: number;
  previousSpin: number;
  outboundHits: Set<number>;
  returnHits: Set<number>;
  spinHits: Map<number, { count: number; next: number }>;
};

const epsilon = 1e-8;
const enemyPadding = 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function sweep(
  g: Game,
  from: Point,
  to: Point,
  width: number,
  hit: (enemy: Enemy, entry: number) => void,
) {
  g.grid.query(
    (from.x + to.x) / 2,
    (from.z + to.z) / 2,
    dist(from, to) / 2 + width + enemyPadding,
    (enemy) => {
      const entry = sweptEnemyContact(from.x, from.z, to.x, to.z, enemy, width);
      if (entry <= 1) hit(enemy, entry);
    },
  );
}

export function bowOrigin(p: Point, angle: number, reach: number) {
  return {
    x: p.x + Math.cos(angle) * reach - Math.sin(angle) * 0.47,
    z: p.z + Math.sin(angle) * reach + Math.cos(angle) * 0.47,
  };
}

function targetWithId(g: Game, id: number) {
  return g.enemies.find((enemy) => enemy.id === id && enemy.hp > 0);
}

function impact(
  g: Game,
  enemy: Enemy,
  damage: number,
  criticalChance: number,
  kind: RangedImpactKind,
  level: number,
  angle: number,
) {
  if (hurt(g, enemy, damage, "ink-hit", true, criticalChance) <= 0) return;
  const hits = g.rangedInk.impacts;
  if (hits.length >= rangedImpactTuning.capacity) hits.shift();
  hits.push({
    kind,
    level,
    at: g.time,
    x: enemy.x,
    z: enemy.z,
    height: 0.87 + enemy.radius * 0.51,
    angle,
  });
}

function advanceArrows(g: Game, dt: number) {
  const state = g.rangedInk;
  for (const a of state.arrows) {
    const from = a.previous;
    from.x = a.x;
    from.z = a.z;
    const travel = Math.min(weapons.bow.speed * dt, a.remaining);
    a.x += Math.cos(a.angle) * travel;
    a.z += Math.sin(a.angle) * travel;
    a.distance += travel;
    a.remaining -= travel;
    const hitEnemy = (enemy: Enemy, entry: number) => {
      if (a.hits.has(enemy.id)) return;
      a.hits.add(enemy.id);
      const scale = g.player.characterId === "el_cartografo" ? horizon(a.distance - travel * (1 - entry)) : 1;
      impact(g, enemy, a.damage * scale, a.criticalChance, "arrow", a.level, a.angle);
    };
    if (Number.isFinite(a.pierce)) {
      const contacts: { enemy: Enemy; entry: number }[] = [];
      sweep(g, from, a, a.width, (enemy, entry) => {
        if (!a.hits.has(enemy.id)) contacts.push({ enemy, entry });
      });
      contacts.sort((a, b) => a.entry - b.entry);
      for (const { enemy, entry } of contacts) {
        hitEnemy(enemy, entry);
        if (a.hits.size < a.pierce) continue;
        a.x = mix(from.x, a.x, entry);
        a.z = mix(from.z, a.z, entry);
        a.remaining = 0;
        break;
      }
    } else {
      sweep(g, from, a, a.width, hitEnemy);
    }
  }
  state.arrows = state.arrows.filter((a) => a.remaining > epsilon);
  for (const echo of state.echoes) {
    if (echo.fired || g.time + epsilon < echo.at) continue;
    echo.fired = true;
    const hits = new Set<number>();
    for (const track of echo.tracks) {
      if (track.distance <= epsilon) continue;
      sweep(g, track.from, track, echo.width, (enemy) => {
        if (hits.has(enemy.id)) return;
        hits.add(enemy.id);
        impact(g, enemy, echo.damage, secondaryHit, "cut", track.level, track.angle);
      });
    }
  }
  state.echoes = state.echoes.filter((echo) => echo.ends > g.time);
}

function castBow(g: Game, level: number, sizeScale: number, intervalScale: number) {
  const state = g.rangedInk;
  const spec = weapons.bow;
  const p = g.player;
  if (!state.bow && g.time + epsilon >= state.bowReady) {
    const target = nearest(g, p.x, p.z, spec.range);
    if (!target) return;
    state.bow = {
      starts: g.time,
      level,
      sizeScale,
      criticalChance: g.stat("critical"),
      damageScale: weaponPower(p) * (1 + passiveValue(g.build.passives, "damage")),
      target: target.id,
      angle: Math.atan2(target.z - p.z, target.x - p.x),
      shots: 0,
      muzzleReach: 0.9,
    };
    state.bowReady = g.time + spec.levels[level].period * intervalScale;
  }
  const cast = state.bow;
  if (!cast) return;
  const stats = spec.levels[cast.level];
  const age = g.time - cast.starts;
  const reach = spec.range;
  if (cast.shots === 0) {
    const current = targetWithId(g, cast.target);
    const target =
      current && dist(current, p) <= reach
        ? current
        : nearest(g, p.x, p.z, reach);
    if (target) {
      cast.target = target.id;
      const distance = dist(p, target);
      cast.muzzleReach = Math.min(0.9, distance * 0.5);
      cast.angle =
        Math.atan2(target.z - p.z, target.x - p.x) -
        Math.asin(Math.min(0.9, 0.47 / Math.max(distance, 0.01)));
    }
    state.bowAngle = cast.angle;
  }
  while (
    cast.shots < stats.shots &&
    age + epsilon >= spec.windup + cast.shots * spec.shotGap
  ) {
    cast.shots++;
    state.lastArrowAt = g.time;
    if (state.arrows.length >= spec.arrowCap) continue;
    const from = bowOrigin(p, cast.angle, cast.muzzleReach);
    const arrow = {
      ...from,
      from,
      previous: { ...from },
      distance: 0,
      angle: cast.angle,
      remaining: reach,
      damage: stats.damage * cast.damageScale,
      criticalChance: cast.criticalChance,
      level: cast.level,
      width: stats.width * cast.sizeScale,
      pierce: stats.pierce,
      hits: new Set<number>(),
    };
    state.arrows.push(arrow);
    g.feedback.special("bow", g.time);
    for(const echo of (cast.copies ??= g.relic.plan(g, targetWithId(g, cast.target)))){
      const copy = {...arrow,previous:{...from},hits:new Set<number>(),criticalChance:secondaryHit,damage:arrow.damage*echo.ratio};
      g.relic.after(g,echo,0,()=>{
        if (g.build.weapons.bow && state.arrows.length < spec.arrowCap) {
          state.arrows.push(copy);
          g.feedback.special("bow", g.time);
        }
      });
    }
    if (stats.echo && !cast.echo && state.echoes.length < spec.echoCap) {
      cast.echo = {
        at: Infinity,
        ends: Infinity,
        fired: false,
        tracks: [],
        damage: spec.echoDamage * cast.damageScale,
        criticalChance: cast.criticalChance,
        width: spec.echoWidth * cast.sizeScale,
      };
      state.echoes.push(cast.echo);
    }
    if (cast.echo) cast.echo.tracks.push(arrow);
  }
  if (cast.shots < stats.shots) return;
  if (cast.echo) {
    cast.echo.at = g.time + reach / spec.speed + spec.echoDelay;
    cast.echo.ends = cast.echo.at + spec.echoLife;
  }
  state.bow = undefined;
}

function launchDiscs(g: Game, level: number, scale: number, intervalScale: number) {
  const state = g.rangedInk;
  const spec = weapons.disc;
  const stats = spec.levels[level];
  const p = g.player;
  const target = nearest(g, p.x, p.z, spec.range);
  if (!target) return;

  const angle = Math.atan2(target.z - p.z, target.x - p.x);
  const reach = clamp(dist(p, target) + 2.8, 4.7, spec.range);
  const side = C.arena - 0.45;
  g.feedback.special("disc", g.time);
  const copies=g.relic.plan(g, target);
  for (let i = 0; i < stats.count; i++) {
    const direction =
      angle + (stats.count === 2 ? (i === 0 ? -1 : 1) * spec.spread : 0);
    const from = {
      x: p.x + Math.cos(direction) * 0.45,
      z: p.z + Math.sin(direction) * 0.45,
    };
    state.discs.push({
      ...from,
      from,
      previous: { ...from },
      to: {
        x: clamp(p.x + Math.cos(direction) * reach, -side, side),
        z: clamp(p.z + Math.sin(direction) * reach, -side, side),
      },
      level,
      radius: stats.radius * scale,
      damage: stats.damage * weaponPower(p) * (1 + passiveValue(g.build.passives, "damage")),
      criticalChance: g.stat("critical"),
      rest: spec.rest * intervalScale,
      stage: "out",
      starts: g.time,
      ends: g.time + spec.outwardTime,
      returnUntil: 0,
      waypoints: [],
      bend: i ? -1 : 1,
      spin: direction,
      previousSpin: direction,
      outboundHits: new Set(),
      returnHits: new Set(),
      spinHits: new Map(),
    });
    const original=state.discs.at(-1)!;
    for(const echo of copies){
      const copy:Disc={...original,previous:{...from},waypoints:[],outboundHits:new Set(),returnHits:new Set(),
        spinHits:new Map(),damage:original.damage*echo.ratio,criticalChance:secondaryHit};
      g.relic.after(g,echo,0,()=>{
        if(!g.build.weapons.disc)return;
        copy.starts=g.time;
        copy.ends=g.time+spec.outwardTime;
        state.discs.push(copy);
        g.feedback.special("disc", g.time);
      });
    }
  }
}

function planReturn(g: Game, d: Disc) {
  const spec = weapons.disc;
  const stats = spec.levels[d.level];
  let waypoint: Enemy | undefined;
  if (d.waypoints.length < stats.waypoints) {
    let closest: number = spec.waypointRadius;
    const returnDistance = dist(d, g.player);
    g.grid.query(d.x, d.z, closest, (enemy) => {
      const gap = dist(d, enemy);
      if (
        gap < 0.45 ||
        gap >= closest ||
        d.waypoints.includes(enemy.id) ||
        dist(enemy, g.player) >= returnDistance - 0.25
      )
        return;
      closest = gap;
      waypoint = enemy;
    });
  }
  if (waypoint) d.waypoints.push(waypoint.id);
  d.target = waypoint?.id;
  d.from = { x: d.x, z: d.z };
  d.starts = g.time;
  d.ends = waypoint
    ? d.starts + spec.waypointTime
    : Math.max(
        d.returnUntil,
        d.starts + dist(d, g.player) / spec.returnSpeed,
        d.starts + C.step,
      );
}

function startReturn(g: Game, d: Disc) {
  g.feedback.special("return", g.time);
  d.stage = "return";
  d.returnUntil = g.time + weapons.disc.returnTime;
  planReturn(g, d);
}

function advanceDisc(g: Game, d: Disc, dt: number) {
  const spec = weapons.disc;
  d.previousSpin = d.spin;
  d.spin +=
    (d.stage === "spin" ? spec.holdSpin : spec.flightSpin) * dt * d.bend;
  d.previous.x = d.x;
  d.previous.z = d.z;
  const hitOnce = (hits: Set<number>) => (enemy: Enemy) => {
    if (hits.has(enemy.id)) return;
    hits.add(enemy.id);
    impact(
      g,
      enemy,
      d.damage,
      d.criticalChance,
      "disc",
      d.level,
      Math.atan2(d.z - d.previous.z, d.x - d.previous.x),
    );
  };
  const progress = clamp((g.time - d.starts) / (d.ends - d.starts), 0, 1);
  if (d.stage === "out") {
    d.x = mix(d.from.x, d.to.x, progress);
    d.z = mix(d.from.z, d.to.z, progress);
    sweep(g, d.previous, d, d.radius, hitOnce(d.outboundHits));
    if (g.time + epsilon >= d.ends) {
      const hold = spec.levels[d.level].hold;
      if (hold) {
        d.stage = "spin";
        d.starts = g.time;
        d.ends = g.time + hold;
      } else startReturn(g, d);
    }
  } else if (d.stage === "spin") {
    sweep(g, d, d, d.radius, (enemy) => {
      const hit = d.spinHits.get(enemy.id);
      if (hit && (hit.count >= spec.spinHits || hit.next > g.time + epsilon))
        return;
      d.spinHits.set(enemy.id, {
        count: (hit?.count ?? 0) + 1,
        next: g.time + spec.spinInterval,
      });
      const x = enemy.x - d.x;
      const z = enemy.z - d.z;
      const tangent =
        Math.hypot(x, z) > epsilon
          ? Math.atan2(z, x) - (d.bend * Math.PI) / 2
          : -d.spin;
      impact(g, enemy, d.damage, d.criticalChance, "disc", d.level, tangent);
    });
    if (g.time + epsilon >= d.ends) startReturn(g, d);
  } else {
    const waypoint =
      d.target === undefined ? undefined : targetWithId(g, d.target);
    if (d.target !== undefined && !waypoint) {
      planReturn(g, d);
      return true;
    }
    const target = waypoint ?? g.player;
    const dx = target.x - d.from.x;
    const dz = target.z - d.from.z;
    const length = Math.hypot(dx, dz) || 1;
    const curved = d.waypoints.length > 0;
    const bend = curved
      ? d.bend * Math.sin(progress * Math.PI) * Math.min(0.56, length * 0.18)
      : 0;
    d.x = mix(d.from.x, target.x, progress) - (dz / length) * bend;
    d.z = mix(d.from.z, target.z, progress) + (dx / length) * bend;
    sweep(g, d.previous, d, d.radius, hitOnce(d.returnHits));
    if (g.time + epsilon >= d.ends) {
      if (!waypoint) return false;
      planReturn(g, d);
    }
  }
  return true;
}

export class RangedInk {
  bow?: BowCast;
  bowReady = 0;
  bowAngle = -0.35;
  lastArrowAt = -Infinity;
  arrows: Arrow[] = [];
  echoes: BowEcho[] = [];
  discs: Disc[] = [];
  impacts: RangedImpact[] = [];
  discReady = 0;

  update(g: Game, dt: number) {
    const bow = g.build.weapons.bow;
    const disc = g.build.weapons.disc;
    if (!bow && !disc) return;
    let expired = 0;
    while (
      expired < this.impacts.length &&
      g.time - this.impacts[expired].at + epsilon >= rangedImpactTuning.lifetime
    )
      expired++;
    if (expired) this.impacts.splice(0, expired);
    const scale = 1 + g.stat("range");
    const intervalScale = g.weaponIntervalScale;
    if (bow) {
      advanceArrows(g, dt);
      castBow(g, bow - 1, scale, intervalScale);
    }
    if (this.discs.length) {
      const original = this.discs.find(d=>d.criticalChance>=0);
      this.discs = this.discs.filter((d) => advanceDisc(g, d, dt));
      if (original && !this.discs.some(d=>d.criticalChance>=0))
        this.discReady = g.time + original.rest;
    }
    if (disc && !this.discs.some(d=>d.criticalChance>=0) && g.time + epsilon >= this.discReady)
      launchDiscs(g, disc - 1, scale, intervalScale);
  }
}
