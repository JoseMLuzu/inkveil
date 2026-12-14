import { routeTuning as tuning, ultimateHitCueCap } from "./character-config";
import { hurt, sweptEnemyContact } from "./combat";
import { clamp, dist } from "./config";
import type { Game } from "./model";
import type { Point } from "./player-abilities";
import type { Enemy } from "./types";

export function horizon(distance: number) {
  return 1 + tuning.horizon * clamp(distance / tuning.horizonDistance, 0, 1);
}

export function routeTarget(g: Game) {
  let best: Enemy | undefined;
  for (const enemy of g.enemies) {
    if (enemy.hp > (best?.hp ?? 0) && dist(enemy, g.player) <= tuning.reach) best = enemy;
  }
  return best;
}

type Mark = Point & { at: number };
type Flight = Point & {
  from: Mark; previous: Point; launch: number; landed: boolean; hits: Set<number>;
};

export class Cartography {
  marks: Mark[] = [];
  cast?: {
    aim: Point; target: number; start: number; ends: number;
    damage: number; width: number; flights: Flight[];
  };

  activate(g: Game, target: Enemy, range: number, damage: number) {
    const { x, z } = g.player;
    const path = this.marks.slice();
    if (!path.length || dist(path[path.length - 1], g.player) >= tuning.spacing / 2)
      path.push({ x, z, at: g.time });
    const flights = path.slice(-tuning.marks).map((from, i) => ({
      x: from.x, z: from.z, previous: { x: from.x, z: from.z }, from,
      launch: g.time + tuning.draw + i * tuning.interval, landed: false, hits: new Set<number>(),
    }));
    this.cast = {
      target: target.id, aim: { x: target.x, z: target.z }, start: g.time,
      ends: flights[flights.length - 1].launch + tuning.flight + tuning.fade,
      flights, damage: tuning.damage * damage, width: tuning.width * range,
    };
    g.feedback.special("quill-write", g.time);
    this.marks.length = 0;
  }

  update(g: Game) {
    if (g.player.characterId !== "el_cartografo" || g.player.hp <= 0) return;
    const cast = this.cast;
    if (!cast) {
      while (this.marks.length && g.time - this.marks[0].at > tuning.memory) this.marks.shift();
      if (!this.marks.length || dist(this.marks[this.marks.length - 1], g.player) >= tuning.spacing) {
        const { x, z } = g.player;
        this.marks.push({ x, z, at: g.time });
        if (this.marks.length > tuning.marks) this.marks.shift();
      }
      return;
    }

    // Keep the last known destination if the marked enemy dies or is recycled.
    const target = g.enemies.find(e => e.id === cast.target && e.hp > 0);
    if (target && cast.flights.some(f => !f.landed)) {
      cast.aim.x = target.x;
      cast.aim.z = target.z;
    }
    for (const f of cast.flights) {
      if (f.landed || g.time < f.launch) continue;
      const t = clamp((g.time - f.launch) / tuning.flight, 0, 1);
      f.previous.x = f.x;
      f.previous.z = f.z;
      f.x = f.from.x + (cast.aim.x - f.from.x) * t;
      f.z = f.from.z + (cast.aim.z - f.from.z) * t;
      g.grid.query((f.x + f.previous.x) / 2, (f.z + f.previous.z) / 2,
        dist(f, f.previous) / 2 + cast.width + 2, enemy => {
          if (enemy.hp <= 0 || f.hits.has(enemy.id) ||
            sweptEnemyContact(f.previous.x, f.previous.z, f.x, f.z, enemy, cast.width) > 1) return;
          f.hits.add(enemy.id);
          hurt(g, enemy, cast.damage, f.hits.size <= ultimateHitCueCap ? "ink-hit" : "quiet", false, 0, true);
        });
      if (t >= 1) {
        f.landed = true;
        g.feedback.special(f === cast.flights[cast.flights.length - 1] ? "margin-seal" : "quill-line", g.time);
      }
    }
    if (g.time >= cast.ends) this.cast = undefined;
  }
}
