import type { Game } from "./model";
import type { CombatCue } from "./feedback";
import type { RitualSound } from "./fusion-ritual";
import type { Mix } from "./audio-settings";
import type { FusionId } from "./fusion-config";
import type { InkWeaponId } from "./ink-config";
import { ArchiveAudio } from "./archive-audio";
import { Effects } from "./special-audio";
import { Score } from "./score";

const scale = [0, 3, 5, 7, 10, 12];

// All sound passes through one limiter and two independently adjustable buses.
export class Sound {
  private ctx?: AudioContext;
  private music?: GainNode;
  private foley?: GainNode;
  private score?: Score;
  private effects?: Effects;
  private ambience?: ArchiveAudio;
  private lastCue = 0;
  private lastAction = 0;
  private lastPickup = -Infinity;
  private note = 0;
  private state?: Game["state"];
  private player?: Game["player"];

  constructor(private mix: Mix) {}

  unlock() {
    if (!this.mix.enabled || document.hidden || typeof AudioContext === "undefined") return;
    if (!this.ctx) {
      try {
        const ctx = this.ctx = new AudioContext();
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -9;
        limiter.knee.value = 7;
        limiter.ratio.value = 12;
        limiter.attack.value = .003;
        limiter.release.value = .18;
        limiter.connect(ctx.destination);
        this.music = ctx.createGain();
        this.foley = ctx.createGain();
        this.music.connect(limiter);
        this.foley.connect(limiter);
        this.score = new Score(ctx, this.music);
        this.effects = new Effects(ctx, this.foley);
        this.ambience = new ArchiveAudio(ctx, this.foley);
        this.applyMix();
      } catch (error) {
        console.warn("Audio unavailable", error);
      }
    }
    if (this.ctx && this.ctx.state !== "running")
      void this.ctx.resume().catch(() => { /* Retry on the next gesture. */ });
  }

  visibility() {
    if (!this.ctx) return;
    if (document.hidden) {
      this.effects?.clear();
      void this.ctx.suspend();
    } else if (this.mix.enabled) this.unlock();
  }

  applyMix() {
    if (!this.ctx || !this.music || !this.foley) return;
    const now = this.ctx.currentTime;
    const volume = (value: number) => this.mix.enabled ? value / 100 : 0;
    this.music.gain.setTargetAtTime(volume(this.mix.music), now, .018);
    this.foley.gain.setTargetAtTime(volume(this.mix.effects), now, .018);
    if (!this.mix.enabled || !this.mix.effects) this.effects?.clear();
  }

  menu(confirm: boolean) {
    if (!this.mix.enabled || !this.mix.effects) return;
    if (confirm) this.effects?.play("confirm", .21);
    else this.effects?.play("hover", .087, .96 + .08 * Math.random());
  }

  preview(weapon: InkWeaponId) {
    if (this.mix.enabled && this.mix.effects) this.effects?.action(weapon);
  }

  introImpact() {
    if (this.mix.enabled && this.mix.effects) this.effects?.play("margin-impact", .43);
  }

  fusionRitual(phase: RitualSound, id?: FusionId) {
    if (!this.mix.enabled || !this.mix.effects) return;
    if (phase === "showcase") {
      if (id) this.effects?.action(id);
    } else this.effects?.play(phase, phase === "merge" ? .34 : .56);
  }

  update(g: Game, intro: boolean) {
    const enabled = this.mix.enabled && !document.hidden;
    const audible = enabled && this.mix.effects > 0;
    const playing = audible && g.state === "playing" && !intro;
    if (enabled && this.mix.music) this.score?.update(g, intro);
    if (g.player !== this.player) {
      this.player = g.player;
      this.lastPickup = -Infinity;
      this.effects?.clear();
    }
    this.ambience?.update(g.time, playing && !g.bossSketch && (!g.bossSpawned || g.bossDead));
    if (this.state !== g.state) {
      this.state = g.state;
      if (g.state === "paused" || g.state === "title") this.effects?.clear();
      if (audible && (g.state === "won" || g.state === "lost"))
        this.effects?.play(g.state, .48);
      if (audible && (g.state === "cards" || g.state === "fusion"))
        this.effects?.play("level", .32);
    }
    // Consume muted events too, so unmuting never replays a previous volley.
    for (const cue of g.feedback.specials) {
      if (cue.seed <= this.lastAction) continue;
      this.lastAction = cue.seed;
      if (!playing || g.time - cue.at >= .16) continue;
      this.effects?.action(cue.kind, cue.seed);
      if (cue.kind === "stage-crash" || cue.kind === "entrance" || cue.kind === "page-release" ||
          cue.kind === "ink-seam" || cue.kind === "margin-impact") this.score?.accent();
    }
    for (const cue of g.feedback.cues) {
      if (cue.seed <= this.lastCue) continue;
      this.lastCue = cue.seed;
      if (!audible || g.time - cue.at > .16) continue;
      if (cue.kind === "boss") this.effects?.play("vanish", .51);
      else if (playing) this.playCue(cue, g.player.x);
    }
  }

  private playCue(cue: CombatCue, x: number) {
    const fx = this.effects;
    if (!fx) return;
    const pan = Math.max(-.57, Math.min(.57, (cue.x - x) * .09));
    const pitch = .91 + (cue.seed % 7) * .03;
    switch (cue.kind) {
      case "hit":
      case "ink-hit": fx.play("hit", .123, pitch, 0, pan); break;
      case "impact": fx.play("impact", .12 + .11 * cue.amount, pitch, 0, pan); break;
      case "death": fx.play("death", .165, pitch, 0, pan); break;
      case "heal": fx.play("heal", .116); break;
      case "hurt": fx.play("hurt", .44); break;
      case "pickup":
        if (cue.amount) fx.play("coin", .125);
        else {
          this.note = cue.at - this.lastPickup < .44 ? (this.note + 1) % scale.length : 0;
          this.lastPickup = cue.at;
          fx.play("pickup", .132, 2 ** (scale[this.note] / 12));
        }
    }
  }

  dispose() {
    this.effects?.dispose();
    this.score?.dispose();
    this.ambience?.dispose();
    if (this.ctx && this.ctx.state !== "closed") void this.ctx.close();
  }
}
