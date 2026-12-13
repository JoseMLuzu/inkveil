import type { Game } from "./model";
import type { CombatCue, CueKind } from "./feedback";
import type { RitualSound } from "./fusion-ritual";
import { ArchiveAudio } from "./archive-audio";
import { SpecialAudio } from "./special-audio";

const cueRank: Record<CueKind, number> = {
  hit: 1,
  "ink-hit": 1,
  pickup: 2,
  heal: 3,
  death: 3,
  impact: 4,
  burst: 5,
  hurt: 6,
  boss: 7,
};

// Synthesize audio locally and start playback after player interaction.
export class Sound {
  context: AudioContext | undefined;
  enabled = false;
  lastShot = 0;
  private lastCue = 0;
  private lastPickup = -Infinity;
  private note = 0;
  private readonly notes = [523, 659, 784, 880, 1047, 1175];
  private nextCueAt = 0;
  private pendingImpact?: CombatCue;
  private ambience: ArchiveAudio | undefined;
  private specials?: SpecialAudio;
  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.context ??= new AudioContext();
      this.ambience ??= new ArchiveAudio(this.context);
      this.specials ??= new SpecialAudio(this.context);
      void this.context.resume();
      this.tone(440, 0.18, 0.04);
    }
  }
  tone(
    freq: number,
    duration: number,
    volume: number,
    type: OscillatorType = "sine",
    endRatio = .4,
  ) {
    if (!this.enabled || !this.context) return;
    const ctx = this.context,
      osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * endRatio, t + duration);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }
  update(g: Game) {
    if (g.time < this.lastPickup) this.lastPickup = -Infinity;
    const audible = this.enabled && g.state === "playing";
    this.ambience?.update(g.time, audible);
    this.specials?.update(g.feedback.specials, g.time, audible);
    let strongest = this.pendingImpact;
    for (const cue of g.feedback.cues) {
      if (cue.seed <= this.lastCue) continue;
      this.lastCue = cue.seed;
      if (!strongest || cueRank[cue.kind] >= cueRank[strongest.kind]) strongest = cue;
    }
    this.pendingImpact = undefined;
    if (!this.enabled || !this.context) return;
    if (strongest && g.time >= strongest.at && g.time - strongest.at < 0.13) {
      if (this.context.currentTime >= this.nextCueAt) {
        this.nextCueAt = this.context.currentTime + (strongest.kind === "impact" ? 0.09 : 0.06);
        this.playCue(strongest);
      } else if (strongest.kind === "impact") {
        this.pendingImpact = strongest;
      }
    }
    if (g.state !== "playing") return;
    if (g.time < this.lastShot) this.lastShot = g.time;
    if (g.attack > 0.5 && g.time - this.lastShot > 0.25) {
      this.tone(900, 0.07, 0.015, "triangle");
      this.lastShot = g.time;
    }
  }

  dispose() {
    this.ambience?.dispose();
    this.specials?.dispose();
    if (this.context && this.context.state !== "closed")
      void this.context.close();
  }

  introImpact() {
    this.tone(126, 0.31, 0.042, "sine");
    this.tone(560, 0.08, 0.018, "triangle");
  }

  fusionRitual(phase: RitualSound) {
    if (phase === "merge") {
      this.tone(155, 0.28, 0.054, "triangle");
      this.tone(377, 0.13, 0.021);
    } else if (phase === "showcase") {
      this.tone(120, .19, .047, "triangle");
      this.tone(680, .071, .029, "sawtooth");
    } else {
      this.tone(98, 0.51, 0.075, "sine");
      this.tone(294, 0.38, 0.045, "triangle");
      this.tone(587, 0.25, 0.025);
    }
  }

  private playCue(cue: CombatCue) {
    switch (cue.kind) {
      case "ink-hit":
        this.tone(210 + (cue.seed % 4) * 31, 0.075, 0.047, "triangle");
        this.tone(870, 0.035, 0.02, "sawtooth");
        break;
      case "hit":
        this.tone(490 + (cue.seed % 4) * 38, 0.06, 0.035, "triangle");
        break;
      case "impact": {
        const weight = cue.amount;
        this.tone(102 - weight * 19, 0.13 + weight * 0.10, 0.033 + weight * 0.062);
        this.tone(187 - weight * 24, 0.10, 0.022 + weight * 0.028, "triangle");
        this.tone(930 + (cue.seed % 5) * 49, 0.04, 0.014 + weight * 0.012, "sawtooth");
        break;
      }
      case "death":
        this.tone(218, 0.13, 0.055, "triangle");
        this.tone(735, 0.08, 0.021);
        break;
      case "pickup":
        this.note = cue.at > this.lastPickup && cue.at - this.lastPickup < .44
          ? Math.min(this.note + 1, this.notes.length - 1) : 0;
        this.lastPickup = cue.at;
        this.tone(this.notes[this.note] * (cue.amount ? .75 : 1), .125, .031, "sine", 1.05);
        break;
      case "heal":
        this.tone(750, 0.12, 0.03, "triangle");
        break;
      case "hurt":
        this.tone(95, 0.25, 0.1, "triangle");
        break;
      case "burst":
        break;
      case "boss":
        this.tone(122, 0.4, 0.095, "triangle");
        this.tone(275, 0.23, 0.035, "sawtooth");
        break;
    }
  }
}
