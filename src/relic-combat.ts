import type { Game } from "./model";
import type { Enemy } from "./types";
import { playerRadius } from "./character-config";
import { Kind } from "./enemy-clips";
import { dist } from "./config";
import { hurt } from "./combat";
import { addBleed } from "./ink-status";
import { Relic as R, inkwellHealing, rank, value, relics } from "./relics";
import { relicAnimationDuration } from "./relic-animation";

type Point = { x: number; z: number };
export type Echo = { id: number; delay: number; ratio: number };
type Cue = Point & { id: number; level: number; at: number; target?: number; targetPoint?: Point; links?: number[] };
export const tuning = {
  near: 6 * playerRadius,
  link: 8 * playerRadius,
  shieldSeconds: 15,
  freezeSeconds: 1,
  witherSeconds: 1.5,
  blast: 60,
  critical: 0.05,
  weakened: 0.35,
  extraPerMinute: 10,
  maxCues: 18,
};
const top = (id: number) => relics[id].valores.at(-1)!;
const point = ({ x, z }: Point) => ({ x, z });
function nearby(g: Game, p: Point, n: number, exclude?: Enemy) {
  return g.enemies
    .filter((e) => e !== exclude && e.hp > 0 && dist(p, e) <= tuning.link)
    .sort((a, b) => dist(p, a) - dist(p, b))
    .slice(0, n)
    .map((e) => e.id);
}
export class RelicCombat {
  shield = 0;
  orbitCopies?: Echo[];
  decoy?: Point & { ends: number; links: number[] };
  cues: Cue[] = [];
  private timers: Record<number, number> = {};
  private pending: { at: number; run: () => void }[] = [];
  private freeze?: Point & { ends: number; blast: boolean };
  private healAt = 0;

  private executions: number[] = [];
  private aura = false;
  private cue(g: Game, id: number, p: Point = g.player, target?: number, links?: number[], targetPoint?: Point) {
    if (this.cues.some((c) => c.id === id && g.time - c.at < 0.16)) return;
    if (this.cues.length >= tuning.maxCues) this.cues.shift();
    this.cues.push({ ...point(p), id, level: rank(g.build, id) || 3, at: g.time, target, links, targetPoint });
  }
  equip(g: Game, id: number) {
    const b = g.build;
    for (const part of relics[id].receta ?? []) delete this.timers[part];
    if (id === R.Dance) this.decoy = undefined;
    if (id === R.Wither) this.freeze = undefined;
    if (id === R.Heart || id === R.Martyr) this.timers[id] ??= g.time + tuning.shieldSeconds;
    if (id === R.Mirror || id === R.Clock || id === R.Wither)
      this.timers[id] = Math.min(this.timers[id] ?? Infinity, g.time + value(b, id));
  }
  coins(g: Game, n: number) {
    return n * (1 + (rank(g.build, R.Price) ? top(R.Seal) : value(g.build, R.Seal)) / 100);
  }
  collectCoin(g: Game, n: number, source: Point = g.player) {
    g.coins += this.coins(g, n);
    if (rank(g.build, R.Seal) || rank(g.build, R.Price)) this.cue(g, R.Seal, source);
  }
  private heal(g: Game, n: number) {
    const p = g.player;
    if (p.hp <= 0 || p.hp >= p.maxHp || !n) return false;
    const amount = Math.min(n, p.maxHp - p.hp);
    p.hp += amount;
    g.feedback.emit("heal", p.x, p.z, g.time, amount);
    return true;
  }
  kill(g: Game, e: Enemy) {
    if (g.time + 1e-8 < this.healAt) return;
    const pact = value(g.build, R.Pact);
    if (
      pact
        ? (e.ink?.bleed?.ends ?? -1) >= g.time
        : rank(g.build, R.Inkwell) && g.rng() < value(g.build, R.Inkwell) / 100
    ) {
      if (this.heal(g, pact || inkwellHealing)) {
        this.healAt = g.time + 1;
        this.cue(g, pact ? R.Pact : R.Inkwell, e);
      }
    }
  }
  dash(g: Game) {
    const id = rank(g.build, R.Dance) ? R.Dance : R.Mask;
    if (!rank(g.build, id)) return;
    const links = id === R.Dance ? nearby(g, g.player, value(g.build, R.Dance)) : [];
    this.decoy = {
      ...point(g.player),
      ends: g.time + (id === R.Dance ? top(R.Mask) : value(g.build, R.Mask)),
      links,
    };
    this.cue(g, id, g.player, undefined, links);
  }
  absorb(g: Game, damage: number, source?: Enemy) {
    const absorbed = Math.min(this.shield, damage);
    this.shield -= absorbed;
    if (absorbed > 0 && !this.shield && rank(g.build, R.Martyr)) {
      this.cue(g, R.Martyr);
      this.area(g, g.player, value(g.build, R.Martyr));
    }
    const lost = Math.min(g.player.hp, damage - absorbed);
    if (lost > 0 && source && value(g.build, R.Thorns)) {
      hurt(g, source, (lost * value(g.build, R.Thorns)) / 100, "ink-hit", false);
      this.cue(g, R.Thorns, g.player, source.id, undefined, point(source));
    }
    return lost;
  }
  execute(g: Game, e: Enemy) {
    if (e.kind === Kind.boss || e.hp <= 0 || e.hp >= (e.maxHp * value(g.build, R.Price)) / 100) return;
    e.hp = 0;
    this.cue(g, R.Price, e);
    this.executions = this.executions.filter((at) => g.time - at < 60);
    if (this.executions.length < tuning.extraPerMinute) {
      g.coins++;
      this.executions.push(g.time);
    }
  }
  direct(g: Game, e: Enemy, dealt: number, critical: boolean) {
    const b = g.build;
    if (critical && (rank(b, R.Pact) || (rank(b, R.Quill) && g.rng() < value(b, R.Quill) / 100))) {
      const bleed = e.ink?.bleed;
      if (bleed && bleed.ends > g.time) bleed.ends = Math.max(bleed.ends, g.time + 3);
      else addBleed(e, g.time);
      if (rank(b, R.Quill)) this.cue(g, R.Quill, e, e.id);
    }
    if (rank(b, R.Eye) && e.hp < e.maxHp * tuning.weakened) this.cue(g, R.Eye, e, e.id);
    const linked = this.decoy?.links;
    const thread = value(b, R.Thread);
    const links = thread ? nearby(g, e, 2, e) : linked?.includes(e.id) ? linked : undefined;
    if (!links?.length) return;
    if (thread) this.cue(g, R.Thread, e, e.id, links);
    for (const other of g.enemies)
      if (other !== e && links.includes(other.id))
        hurt(g, other, (dealt * (thread || top(R.Thread))) / 100, "ink-hit", false);
  }
  plan(g: Game, target?: Point & { id?: number }) {
    const copies: Echo[] = [];
    if (rank(g.build, R.Scroll) && g.rng() < value(g.build, R.Scroll) / 100)
      copies.push({ id: R.Scroll, delay: 0.25, ratio: 0.5 });
    if (g.time + 1e-8 >= this.timers[R.Mirror]) {
      copies.push({ id: R.Mirror, delay: 0.05, ratio: 0.5 });
      this.timers[R.Mirror] = g.time + value(g.build, R.Mirror);
    }
    if (rank(g.build, R.Author))
      copies.push({ id: R.Author, delay: 0.3, ratio: value(g.build, R.Author) / 100 });
    const targetPoint = target && point(target);
    const targetId = target?.id;
    for (const copy of copies) this.after(g, copy, 0, () => this.cue(g, copy.id, g.player, targetId, undefined, targetPoint));
    return copies;
  }
  after(g: Game, copy: Echo, offset: number, run: () => void) {
    this.pending.push({
      at: g.time + copy.delay + offset,
      run: () => {
        if (rank(g.build, copy.id)) run();
      },
    });
  }
  release(g: Game) {
    if (!this.pending.length) return;
    this.pending = this.pending.filter((event) => {
      if (event.at > g.time + 1e-8) return true;
      event.run();
      return false;
    });
  }
  private area(g: Game, p: Point, amount: number) {
    for (const e of g.enemies) if (dist(e, p) <= tuning.near) hurt(g, e, amount, "ink-hit", false);
  }
  speed(g: Game, e: Enemy) {
    if (e.slowImmune || e.attack?.slowImmune) return 1;
    if (this.freeze && dist(e, this.freeze) <= tuning.near) return e.kind === Kind.boss ? 0.8 : 0;
    const slow = rank(g.build, R.Wither) ? top(R.Candle) : value(g.build, R.Candle);
    if (!slow || dist(g.player, e) > tuning.near) return 1;
    if (!this.aura && rank(g.build, R.Candle)) {
      this.aura = true;
      this.cue(g, R.Candle);
    }
    return 1 - Math.min(e.kind === Kind.boss ? 20 : 100, slow) / 100;
  }
  tick(g: Game) {
    const t = g.time + 1e-8;
    if (this.cues.length) this.cues = this.cues.filter((c) => t - c.at < relicAnimationDuration(c.id, tuning.witherSeconds));
    if (this.decoy && t >= this.decoy.ends) this.decoy = undefined;

    if (this.aura && !g.enemies.some((e) => dist(e, g.player) <= tuning.near)) this.aura = false;
    if (this.freeze && t >= this.freeze.ends) {
      if (this.freeze.blast) {
        this.area(g, this.freeze, tuning.blast);
        g.addInkImpact("inkwell", this.freeze.x, this.freeze.z, 0, tuning.near * 1.65, 0.35);
      }
      this.freeze = undefined;
    }
    for (const id of [R.Heart, R.Martyr, R.Clock, R.Wither]) {
      if (!(t >= this.timers[id])) continue;
      if (id === R.Heart || id === R.Martyr) {
        this.shield = id === R.Martyr ? top(R.Heart) : value(g.build, R.Heart);
        this.timers[id] += tuning.shieldSeconds;
        this.cue(g, R.Heart);
      } else {
        this.freeze = {
          ...point(g.player),
          ends: g.time + (id === R.Wither ? tuning.witherSeconds : tuning.freezeSeconds),
          blast: id === R.Wither,
        };
        this.timers[id] += value(g.build, id);
        this.cue(g, id, g.player, undefined, g.enemies.filter(e => e.hp > 0 && dist(e, g.player) <= tuning.near).slice(0, 3).map(e => e.id));
      }
    }
  }
}
