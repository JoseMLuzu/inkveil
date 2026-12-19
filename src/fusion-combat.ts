import { passiveValue } from "./passive-config";
import { secondaryHit, hurt, nearest } from "./combat";
import { C, clamp, dist } from "./config";
import { segmentDistanceSq } from "./enemy-clips";
import { fusionAnimationDuration, fusionImpactAt, fusionRecipes, fusionTuning, type FusionId } from "./fusion-config";
import { addBleed, infect } from "./ink-status";
import { inkStatus, inkWeapons } from "./ink-config";
import { weaponScale } from "./player";
import type { Game } from "./model";

type Point = { x: number; z: number };
type Band = Point & { radius: number; inner?: number };
type Ray = { from: Point; to: Point; width: number };
type Pulse = {
  at: number;
  areas: (Band | Ray)[];
  multiplier: number;
  status?: "bleed" | "infection" | "condemn";
  paint?: Ray[];
};
export type FusionCast = {
  origin: Point;
  x: number;
  z: number;
  angle: number;
  started: number;
  damageScale: number;
  durationScale: number;
  criticalChance: number;
  scale: number;
  damage: number;
  pulses: Pulse[];
  nextPulse: number;
};

function buildCast(g: Game, id: FusionId, scale: number, debut: boolean): FusionCast | undefined {
  const recipe = fusionRecipes[id];
  const p = g.player;
  const target = nearest(g, p.x, p.z, recipe.reach);
  if (!target && !debut) return;
  const a = target
    ? Math.atan2(target.z - p.z, target.x - p.x)
    : Math.atan2(p.z - g.previousPlayer.z, p.x - g.previousPlayer.x);
  const centered = id === "severed_verse" || id === "plaguewheel" || id === "endless_margin";
  const center = centered ? { x: p.x, z: p.z } : target ? { x: target.x, z: target.z } : {
    x: clamp(p.x + Math.cos(a) * 4.3, 1.2 - C.arena, C.arena - 1.2),
    z: clamp(p.z + Math.sin(a) * 4.3, 1.2 - C.arena, C.arena - 1.2),
  };
  const point = (d: number, angle = a, origin = center) => ({
    x: origin.x + Math.cos(angle) * d * scale,
    z: origin.z + Math.sin(angle) * d * scale,
  });
  const band = (radius: number, inner = 0, origin = center): Band =>
    ({ ...origin, radius: radius * scale, inner: inner * scale });
  const chord = (angle: number, half: number, width: number): Ray =>
    ({ from: point(-half, angle), to: point(half, angle), width: width * scale });
  const spread = (angle: number, length: number, width: number): Ray =>
    ({ from: center, to: point(length, angle), width: width * scale });
  const hit = (
    areas: Pulse["areas"], status?: Pulse["status"], at = fusionImpactAt, multiplier = 1, paint?: Ray[],
  ): Pulse => ({ at, areas, status, multiplier, paint });
  const cross = [chord(a - 0.65, 4.5, 2.1), chord(a + 0.65, 4.5, 2.1)];
  const branches = [spread(a - 0.58, 5, 1.9), spread(a, 6, 2), spread(a + 0.58, 5, 1.9)];
  let pulses: Pulse[];
  switch (id) {
    case "crossfire_script":
      pulses = [hit(cross, "bleed")];
      break;
    case "severed_verse":
      pulses = [hit([band(3.1, 0, point(2.2)), band(3.1, 0, point(-2.2))], "bleed")];
      break;
    case "split_sentence":
      pulses = [
        hit(cross),
        hit(Array.from({ length: 8 }, (_, i) => spread(a + i * Math.PI / 4, 6, 0.9)), undefined, fusionTuning.echoAt, 0.55),
      ];
      break;
    case "final_decree":
      pulses = [-1, 0, 1].map((offset, index) =>
        hit([band(2.3, 0, point(offset * 3.35))], "condemn", fusionImpactAt + index * fusionTuning.stampInterval));
      break;
    case "forbidden_canvas":
      pulses = [hit([band(4.7)], undefined, fusionImpactAt, 1, [chord(a, 3.15, 5.5)])];
      break;
    case "living_mural":
      pulses = [hit(branches, "infection", fusionImpactAt, 1, branches)];
      break;
    case "plaguewheel":
      pulses = [
        hit([band(4.5)], "infection"),
        hit([band(7.1, 3.8)], "infection", fusionTuning.echoAt, 0.65),
      ];
      break;
    case "endless_margin":
      pulses = [hit([band(7.2, 4.4)]), hit([band(4.6, 1.6)], undefined, fusionTuning.echoAt, 0.85)];
      break;
  }
  // The debut attack keeps the release and impact while skipping part of the wind-up.
  const started = g.time - (debut ? 0.29 : 0);
  const { passives } = g.build;
  const damageScale = weaponScale(p) * (1 + passiveValue(passives, "damage"));
  return {
    ...center, origin: { x: p.x, z: p.z }, angle: a, started, scale, damageScale,
    damage: recipe.damage * C.basePower * damageScale,
    durationScale: 1 + g.stat("persistence"),
    criticalChance: g.stat("critical"),
    pulses, nextPulse: 0,
  };
}

function resolvePulse(g: Game, id: FusionId, cast: FusionCast, pulse: Pulse) {
  g.feedback.special(id, g.time);
  const reach = pulse.areas.reduce((max, area) => Math.max(max, "from" in area
    ? Math.max(dist(cast, area.from), dist(cast, area.to)) + area.width / 2
    : dist(cast, area) + area.radius), 0);

  let hitCount = 0;
  let impactPoint: { x: number; z: number; distance: number } | undefined;
  // Visit each enemy once per pulse, even if it overlaps multiple branches.
  g.grid.query(cast.x, cast.z, reach + 2, (e) => {
    const overlaps = pulse.areas.some((area) => {
      if ("from" in area)
        return segmentDistanceSq(area.from.x, area.from.z, area.to.x, area.to.z, e.x, e.z) <= (area.width / 2 + e.radius) ** 2;
      const d = dist(e, area);
      return d <= area.radius + e.radius && d + e.radius >= (area.inner ?? 0);
    });
    if (!overlaps) return;
    if (pulse.status === "infection") infect(e, g.time, {
      damage: fusionTuning.infectionDamage * C.basePower * cast.damageScale,
      spread: fusionTuning.infectionRadius,
      duration: inkStatus.infection.duration * cast.durationScale,
      early: false,
    });
    if (hurt(g, e, cast.damage * pulse.multiplier, "ink-hit", true, cast.criticalChance) > 0) {
      hitCount++;
      const distance = dist(e, cast);
      if (!impactPoint || distance < impactPoint.distance)
        impactPoint = { x: e.x, z: e.z, distance };
    }
    if (e.hp > 0 && pulse.status === "bleed") addBleed(e, g.time, cast.durationScale, cast.damageScale);
    if (e.hp > 0 && pulse.status === "condemn")
      (e.ink ??= {}).condemnedUntil = g.time + inkStatus.condemn.duration * cast.durationScale;
  });
  if (impactPoint) {
    const { x, z } = impactPoint;
    g.feedback.impact(x, z, g.time, Math.min(1, 0.83 + hitCount * 0.04));
  }

  for (const zone of pulse.paint ?? []) {
    if (g.paint.length >= inkStatus.paintCap) g.paint.shift();
    g.paint.push({
      ...zone.from, fusionPaint: id === "living_mural" ? "mural" : "canvas",
      angle: Math.atan2(zone.to.z - zone.from.z, zone.to.x - zone.from.x),
      length: dist(zone.from, zone.to), width: zone.width,
      starts: g.time - inkWeapons.brush.spread, ends: g.time + fusionTuning.paintDuration * cast.durationScale,
      damage: cast.damage * fusionTuning.paintDamageRatio, slow: fusionTuning.paintSlow,
    });
  }
}

export class FusionCombat {
  readonly casts = new Map<FusionId, FusionCast>();
  private readonly ready = new Map<FusionId, number>();
  private readonly debuts = new Set<FusionId>();

  prime(id: FusionId) {
    this.debuts.add(id);
  }

  update(g: Game) {
    if (!g.build.fusions?.length) return;
    for (const id of g.build.fusions) {
      let cast = this.casts.get(id);
      if (cast) {
        const age = g.time - cast.started;
        while (cast.nextPulse < cast.pulses.length && age + 1e-8 >= cast.pulses[cast.nextPulse].at)
          resolvePulse(g, id, cast, cast.pulses[cast.nextPulse++]);
        if (age < fusionAnimationDuration) continue;
        this.casts.delete(id);
      }
      if ((this.ready.get(id) ?? 0) > g.time) continue;
      const scale = 1 + g.stat("range");
      cast = buildCast(g, id, scale, this.debuts.has(id));
      if (!cast) continue;
      this.debuts.delete(id);
      this.casts.set(id, cast);
      for(const echo of g.relic.plan(g, cast)){
        const copy = {...cast, started:cast.started+echo.delay, damage:cast.damage*echo.ratio,
          damageScale:cast.damageScale*echo.ratio,criticalChance:secondaryHit};
        for(const pulse of copy.pulses)
          g.relic.after(g,echo,pulse.at+cast.started-g.time,()=>resolvePulse(g,id,copy,pulse));
      }
      this.ready.set(id, g.time + fusionRecipes[id].cooldown * g.weaponIntervalScale);
    }
  }

  clear() {
    this.casts.clear();
    this.ready.clear();
    this.debuts.clear();
  }
}
