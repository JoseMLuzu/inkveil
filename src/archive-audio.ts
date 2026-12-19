import { archiveAge, archiveLift } from "./archive-stage";

export class ArchiveAudio {
  private readonly bus: GainNode;
  private readonly wind: AudioBufferSourceNode;
  private readonly windLevel: GainNode;
  private readonly voices: { osc: OscillatorNode; level: GainNode }[];
  private readonly noise: AudioBuffer;
  private lastTime = 0;
  private nextDetail = 5;
  private lastState = "";
  private levelBucket = -1;

  constructor(private readonly context: AudioContext, output: AudioNode) {
    const ctx = context;
    this.bus = ctx.createGain();
    this.bus.gain.value = 0;
    this.bus.connect(output);

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const samples = this.noise.getChannelData(0);
    let smooth = 0;
    for (let i = 0; i < samples.length; i++) {
      const phase = i / samples.length;
      smooth = 0.91 * smooth + 0.09 * (Math.random() * 2 - 1);
      samples[i] = smooth * Math.min(1, phase * 30, (1 - phase) * 30);
    }
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 295;
    this.wind = ctx.createBufferSource();
    this.wind.buffer = this.noise;
    this.wind.loop = true;
    this.windLevel = ctx.createGain();
    this.windLevel.gain.value = 0;
    this.wind.connect(filter).connect(this.windLevel).connect(this.bus);
    this.wind.start();

    this.voices = [98, 146.83, 220].map((frequency, index) => {
      const osc = ctx.createOscillator();
      const level = ctx.createGain();
      osc.type = index === 0 ? "sine" : "triangle";
      osc.frequency.value = frequency;
      level.gain.value = 0;
      osc.connect(level).connect(this.bus);
      osc.start();
      return { osc, level };
    });
  }

  update(time: number, active: boolean) {
    const state = active ? "playing" : "quiet";
    const now = this.context.currentTime;
    if (state !== this.lastState) {
      this.bus.gain.setTargetAtTime(active ? 1 : 0, now, 0.11);
      this.lastState = state;
    }
    if (time < this.lastTime) {
      this.nextDetail = 5;
      this.levelBucket = -1;
    }
    this.lastTime = time;
    if (!active) return;
    const bucket = Math.floor(time * 4);
    if (bucket !== this.levelBucket) {
      this.levelBucket = bucket;
      const opening = Math.max(0, Math.min(1, (time - 3) / 16));
      const age = archiveAge(time);
      const lift = archiveLift(time);
      this.windLevel.gain.setTargetAtTime(
        opening * (0.32 + 0.12 * age) * (0.85 + 0.15 * Math.sin(time * 0.29)),
        now,
        0.45,
      );
      const levels = [
        0.012 * (1 - 0.67 * lift),
        0.006 * (1 - lift),
        0.003 * Math.max(0, 1 - 2 * lift),
      ];
      this.voices.forEach(({ level }, i) =>
        level.gain.setTargetAtTime(opening * levels[i], now, 0.85),
      );
    }
    if (time < this.nextDetail) return;
    this.nextDetail = time + 6 + Math.random() * 9;
    const variation = Math.random();
    if (variation < 0.35) this.drip();
    else this.rustle(variation > 0.78);
  }

  private drip() {
    const ctx = this.context;
    const now = ctx.currentTime;
    const drop = ctx.createOscillator();
    const level = ctx.createGain();
    drop.frequency.setValueAtTime(595, now);
    drop.frequency.exponentialRampToValueAtTime(238, now + 0.18);
    level.gain.setValueAtTime(0.0001, now);
    level.gain.exponentialRampToValueAtTime(0.024, now + 0.018);
    level.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
    drop.connect(level).connect(this.bus);
    drop.start();
    drop.stop(now + 0.22);
    drop.onended = () => {
      drop.disconnect();
      level.disconnect();
    };
  }

  private rustle(whisper: boolean) {
    const ctx = this.context;
    const now = ctx.currentTime;
    const duration = whisper ? 1.3 : 0.33;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const level = ctx.createGain();
    source.buffer = this.noise;
    filter.type = "bandpass";
    filter.Q.value = whisper ? 3.3 : 0.65;
    filter.frequency.setValueAtTime(whisper ? 760 : 2100, now);
    filter.frequency.exponentialRampToValueAtTime(
      whisper ? 430 : 1050,
      now + duration,
    );
    level.gain.setValueAtTime(0.0001, now);
    level.gain.exponentialRampToValueAtTime(
      whisper ? 0.13 : 0.28,
      now + duration * 0.22,
    );
    level.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(level).connect(this.bus);
    source.start(now, 0.2 + Math.random(), duration);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      level.disconnect();
    };
  }

  dispose() {
    this.wind.stop();
    for (const { osc } of this.voices) osc.stop();
    this.bus.disconnect();
  }
}
