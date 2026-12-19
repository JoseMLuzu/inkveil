import type { FusionId } from "./fusion-config";
import type { InkWeaponId } from "./ink-config";

export type CueKind =
  | "hit"
  | "ink-hit"
  | "impact"
  | "death"
  | "boss"
  | "pickup"
  | "heal"
  | "hurt"
  | "burst";

export type SpecialCueKind =
  | InkWeaponId | FusionId | "return" | "dash" | "warning"
  | "draw" | "arrow" | "summon" | "entrance" | "petals" | "bloom" | "thorns"
  | "porcelain" | "roll" | "scrape" | "spit"
  | "string-snap" | "wood-step" | "stage-crash"
  | "binding-slam" | "binding-pull" | "paper-land"
  | "page-gather" | "page-release"
  | "ink-gather" | "ink-dash" | "ink-seam"
  | "quill-write" | "margin-seal" | "quill-line" | "margin-impact";

export interface SpecialCue {
  kind: SpecialCueKind;
  at: number;
  seed: number;
}

export interface CombatCue {
  kind: CueKind;
  x: number;
  z: number;
  at: number;
  amount: number;
  defeated?: { kind: number; facing: number; walk: number };
  seed: number;
}

export const weaponFeedback = {
  heavyDamage: 50,
  damageForFullImpact: 145,
  impactGap: 0.09,
  shakeDuration: 0.16,
  markDuration: 0.34,
};

export class CombatFeedback {
  readonly cues: CombatCue[] = [];
  readonly specials: SpecialCue[] = [];
  private sequence = 0;
  private specialSequence = 0;
  private lastImpact?: CombatCue;

  emit(kind: CueKind, x: number, z: number, at: number, amount = 0): CombatCue {
    if (this.cues.length >= 64) {
      const preserve = this.cues[0] === this.lastImpact &&
        at - this.cues[0].at < weaponFeedback.markDuration;
      this.cues.splice(preserve ? 1 : 0, 1);
    }
    const cue = { kind, x, z, at, amount, seed: ++this.sequence };
    this.cues.push(cue);
    return cue;
  }

  impact(x: number, z: number, at: number, strength: number) {
    const last = this.lastImpact;
    if (last && at - last.at < weaponFeedback.impactGap) {
      // A fusion can strengthen a hit in the same step while keeping a single shake.
      if (at === last.at && strength > last.amount) Object.assign(last, { x, z, amount: strength });
      return;
    }
    this.lastImpact = this.emit("impact", x, z, at, strength);
  }

  special(kind: SpecialCueKind, at: number) {
    // Several chain contacts or simultaneous projectiles share one sound.
    const last = this.specials.at(-1);
    if (last?.at === at && last.kind === kind && (kind === "pistols" || kind === "kusarigama" || kind === "warning")) return;
    if (this.specials.length >= 64) this.specials.shift();
    this.specials.push({ kind, at, seed: ++this.specialSequence });
  }

  expire(now: number) {
    let count = 0;
    while (count < this.cues.length && now - this.cues[count].at > 0.68)
      count++;
    if (count) this.cues.splice(0, count);
    while (this.specials.length && now - this.specials[0].at > 0.68) this.specials.shift();
  }

  clear() {
    this.cues.length = 0;
    this.specials.length = 0;
    this.lastImpact = undefined;
  }
}
