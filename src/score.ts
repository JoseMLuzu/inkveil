import cover from "./assets/audio/cover.mp3?url";
import archive from "./assets/audio/archive.mp3?url";
import garden from "./assets/audio/garden.mp3?url";
import theater from "./assets/audio/theater.mp3?url";
import binder from "./assets/audio/boss-archive.mp3?url";
import flower from "./assets/audio/boss-garden.mp3?url";
import puppet from "./assets/audio/boss-theater.mp3?url";
import type { Game } from "./model";
import type { ScenarioId } from "./archive-layout";

const chapters: Record<ScenarioId, [string, string]> = {
  archivo_olvidado: [archive, binder],
  jardin_de_tinta: [garden, flower],
  teatro_marionetas: [theater, puppet],
};

export async function decode(ctx: AudioContext, url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Audio request failed (${response.status})`);
  return ctx.decodeAudioData(await response.arrayBuffer());
}

// Keep one decoded loop, plus the outgoing voice during the crossfade.
export class Score {
  private track?: string;
  private request?: AbortController;
  private current?: { source: AudioBufferSourceNode; level: GainNode };
  private intensity = -1;
  private readonly bus: GainNode;

  constructor(private ctx: AudioContext, destination: AudioNode) {
    this.bus = ctx.createGain();
    this.bus.connect(destination);
  }

  update(g: Game, intro: boolean) {
    const boss = !g.bossDead && (g.bossSpawned || !!g.bossSketch);
    const track = g.state === "title" ? cover
      : g.state === "won" || g.state === "lost" ? undefined
      : chapters[g.scenarioId][boss ? 1 : 0];
    const intensity = g.state === "title" ? .86 : g.state === "paused" ? .18
      : g.state === "fusion-reveal" ? .12 : g.state !== "playing" || intro ? .41
      : g.bossSketch ? .31 : boss ? .55 : .45;
    if (this.intensity !== intensity) {
      this.intensity = intensity;
      this.bus.gain.cancelScheduledValues(this.ctx.currentTime);
      this.bus.gain.setTargetAtTime(intensity, this.ctx.currentTime, .105);
    }
    if (track === this.track) return;
    this.track = track;
    this.request?.abort();
    this.fadeOut();
    if (!track) return;
    this.request = new AbortController();
    const { signal } = this.request;
    void decode(this.ctx, track, signal).then(buffer => {
      if (signal.aborted) return;
      const source = this.ctx.createBufferSource();
      const level = this.ctx.createGain();
      const now = this.ctx.currentTime;
      source.loop = true;
      source.buffer = buffer;
      level.gain.setValueAtTime(0, now);
      level.gain.linearRampToValueAtTime(1, now + .69);
      source.connect(level).connect(this.bus);
      source.onended = () => { source.disconnect(); level.disconnect(); };
      source.start();
      this.current = { source, level };
    }).catch(error => {
      if (!signal.aborted) console.warn("Could not decode music", error);
    });
  }

  // Clear a short pocket for finishers without restarting the underlying loop.
  accent() {
    const now = this.ctx.currentTime;
    if (this.intensity <= 0) return;
    const gain = this.bus.gain;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(this.intensity * .48, now, .024);
    gain.setTargetAtTime(this.intensity, now + .22, .21);
  }

  private fadeOut() {
    if (!this.current) return;
    const { source, level } = this.current;
    const now = this.ctx.currentTime;
    const start = level.gain.value;
    level.gain.cancelScheduledValues(now);
    level.gain.setValueAtTime(start, now);
    level.gain.linearRampToValueAtTime(0, now + .77);
    source.stop(now + .78);
    this.current = undefined;
  }

  dispose() {
    this.request?.abort();
    this.fadeOut();
    this.bus.disconnect();
  }
}
