import { gardenRooted } from "./garden-config";
import { passiveValue } from "./passive-config";
import { moveAroundStacks } from "./archive-layout";
import { hurt } from "./combat";
import { C, clamp } from "./config";
import { Kind } from "./enemy-clips";
import type { Game } from "./model";

export const blankPageTiming = {
  prepare: 0.28,
  expanded: 0.75,
  dissolved: 1.15,
  end: 1.45,
} as const;

export interface BlankPage {
  x: number;
  z: number;
  started: number;
  hits: Set<number>;
  announced: boolean;
  erased: { x: number; z: number; at: number }[];
  pushScale?: number;
}

export function blankPageRadius(age: number) {
  return C.burstRadius * clamp(
    (age - blankPageTiming.prepare) / (blankPageTiming.expanded - blankPageTiming.prepare),
    0,
    1,
  );
}

// Returns the radius during expansion, including the last step.
function crossingRadius(page: BlankPage, time: number, dt: number) {
  const age = time - page.started;
  if (age < blankPageTiming.prepare || age - dt >= blankPageTiming.expanded)
    return 0;
  return blankPageRadius(age);
}

export function updateBlankPage(g: Game, dt: number) {
  const page = g.blankPage;
  if (!page) return 0;
  const age = g.time - page.started;
  if (age >= blankPageTiming.end) {
    g.blankPage = undefined;
    return 0;
  }

  const radius = crossingRadius(page, g.time, dt);
  if (radius === 0) return 0;
  if (!page.announced) {
    page.announced = true;
    g.feedback.emit("burst", page.x, page.z, g.time);
    g.feedback.special("page-release", g.time);
  }
  for (const e of g.enemies) {
    if (e.hp <= 0 || page.hits.has(e.id)) continue;
    const dx = e.x - page.x;
    const dz = e.z - page.z;
    const distance = Math.hypot(dx, dz);
    if (distance > radius + e.radius) continue;
    page.hits.add(e.id);
    hurt(g, e, C.burstDamage, "hit", false);
    if (e.hp <= 0 || e.kind === Kind.boss || gardenRooted(e)) continue;
    const push = C.burstPush * (page.pushScale ?? 1) * (e.kind === Kind.recorte ? C.burstElitePushRatio : 1);
    const nx = distance > 0 ? dx / distance : 1;
    const nz = distance > 0 ? dz / distance : 0;
    moveAroundStacks(e, nx * push, nz * push, e.radius, C.arena - 0.5, false, g.scenario.obstacles);
  }
  return radius;
}
