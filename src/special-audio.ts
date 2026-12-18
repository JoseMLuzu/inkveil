import type { SpecialCue, SpecialCueKind } from "./feedback";

type Voice = [shape: "sine" | "triangle" | "paper", from: number, to: number,
  duration: number, gain: number, swell?: number];

const sounds: Record<SpecialCueKind, Voice[]> = {
  "string-snap": [
    ["paper", 5500, 1200, .09, .23],
    ["triangle", 725, 145, .24, .075],
    ["triangle", 310, 62, .31, .045],
  ],
  "wood-step": [
    ["triangle", 204, 79, .12, .074],
    ["sine", 93, 44, .25, .095],
    ["paper", 1040, 330, .12, .10],
  ],
  "stage-crash": [
    ["sine", 129, 32, .58, .32],
    ["triangle", 242, 55, .26, .14],
    ["paper", 3100, 280, .48, .35],
    ["paper", 690, 81, .56, .24],
  ],
  "binding-pull": [
    ["paper", 260, 1250, .42, .105, .86],
    ["triangle", 48, 83, .39, .06, .78],
  ],
  "binding-slam": [
    ["sine", 136, 33, .5, .26],
    ["triangle", 188, 53, .22, .115],
    ["paper", 3200, 310, .31, .25],
    ["sine", 560, 172, .15, .045, .32],
  ],
  "paper-land": [
    ["paper", 1640, 240, .24, .18],
    ["sine", 187, 56, .28, .14],
    ["sine", 340, 710, .14, .036, .28],
  ],
  "page-gather": [
    ["sine", 59, 132, .25, .085, .74],
    ["paper", 330, 1350, .24, .10, .70],
  ],
  "page-release": [
    ["sine", 115, 37, .41, .20],
    ["triangle", 228, 82, .22, .10],
    ["paper", 2600, 480, .36, .23],
  ],
  "ink-gather": [
    ["paper", 880, 2200, .12, .14, .56],
    ["sine", 144, 265, .105, .061, .49],
  ],
  "ink-dash": [
    ["paper", 2600, 680, .235, .18, .16],
    ["triangle", 250, 94, .14, .063],
  ],
  "ink-seam": [
    ["paper", 4000, 1200, .11, .27],
    ["triangle", 530, 124, .17, .11],
    ["sine", 112, 43, .24, .13],
  ],
  "quill-write": [
    ["paper", 1900, 3000, .22, .14, .38],
    ["triangle", 146, 220, .21, .048, .47],
  ],
  "margin-seal": [
    ["sine", 148, 128, .57, .105, .12],
    ["triangle", 222, 196, .42, .047, .11],
    ["sine", 330, 294, .59, .064, .19],
    ["paper", 1680, 990, .14, .10],
  ],
  "quill-line": [
    ["paper", 2450, 890, .16, .14, .15],
    ["triangle", 294, 196, .12, .063],
  ],
  "margin-impact": [
    ["paper", 990, 270, .42, .21],
    ["sine", 133, 35, .44, .24],
    ["triangle", 330, 91, .28, .10],
  ],
};

export class SpecialAudio {
  private readonly mix: GainNode;
  private readonly paper: AudioBuffer;
  private lastCue = 0;
  private audible = false;

  constructor(private readonly context: AudioContext) {
    this.mix = context.createGain();
    this.mix.gain.value = 0;
    this.mix.connect(context.destination);
    this.paper = context.createBuffer(1, Math.ceil(context.sampleRate * .6), context.sampleRate);
    const buffer = this.paper.getChannelData(0);
    let seed = 63013;
    for (let i = 0; i < buffer.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      buffer[i] = seed / 2147483648 - 1;
    }
  }

  update(cues: readonly SpecialCue[], time: number, audible: boolean) {
    if (audible !== this.audible) {
      this.mix.gain.setTargetAtTime(audible ? 1 : 0, this.context.currentTime, .015);
      this.audible = audible;
    }
    for (const cue of cues) {
      if (cue.seed <= this.lastCue) continue;
      this.lastCue = cue.seed;
      if (audible && time - cue.at < .16)
        for (const layer of sounds[cue.kind]) this.play(layer);
    }
  }

  private play([shape, from, to, duration, volume, swell = .035]: Voice) {
    const ctx = this.context;
    const start = ctx.currentTime;
    const stop = start + duration;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + duration * swell);
    gain.gain.exponentialRampToValueAtTime(.0001, stop);
    gain.connect(this.mix);

    if (shape === "paper") {
      const src = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      src.buffer = this.paper;
      filter.type = "bandpass";
      filter.Q.value = .85;
      filter.frequency.setValueAtTime(from, start);
      filter.frequency.exponentialRampToValueAtTime(to, stop);
      src.connect(filter).connect(gain);
      src.start(start, 0, duration);
      src.onended = () => { src.disconnect(); filter.disconnect(); gain.disconnect(); };
    } else {
      const src = ctx.createOscillator();
      src.type = shape;
      src.frequency.setValueAtTime(from, start);
      src.frequency.exponentialRampToValueAtTime(to, stop);
      src.connect(gain);
      src.start(start);
      src.stop(stop);
      src.onended = () => { src.disconnect(); gain.disconnect(); };
    }
  }

  dispose() {
    this.mix.disconnect();
  }
}
