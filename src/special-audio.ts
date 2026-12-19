import sprite from "./assets/audio/foley.json";
import file from "./assets/audio/foley.wav?url";
import { decode } from "./score";
import type { FusionId } from "./fusion-config";
import type { SpecialCueKind } from "./feedback";

type Sample = keyof typeof sprite;
type Layer = [sample: Sample, gain: number, pitch: number, delay: number, pan: number];

// The two voices of a fusion meet at the attack's contact frame.
const duets: Record<FusionId, Layer[]> = {
  crossfire_script: [["pistols", .32, .81, 0, -.29], ["katana", .4, .75, .035, .29]],
  severed_verse: [["kusarigama", .31, .83, 0, -.42], ["katana", .38, .9, .07, .42]],
  split_sentence: [["pistols", .34, .94, 0, .32], ["bow", .33, 1.35, .022, -.32]],
  final_decree: [["seal", .37, .83, 0, 0], ["bow", .23, .71, .019, .22]],
  forbidden_canvas: [["seal", .41, .72, 0, 0], ["brush", .35, .7, .044, -.18]],
  living_mural: [["brush", .34, .78, 0, -.32], ["inkwell", .35, .91, .115, .32]],
  plaguewheel: [["disc", .32, .74, 0, .23], ["inkwell", .28, .73, .046, -.23]],
  endless_margin: [["disc", .32, .88, 0, -.35], ["kusarigama", .32, 1.17, .055, .35]],
};

const levels: Partial<Record<Sample, number>> = {
  katana: .36, pistols: .32, brush: .39, seal: .42, inkwell: .38, bow: .39,
  roll: .27, porcelain: .34, spit: .15,
  disc: .26, return: .19, kusarigama: .21, dash: .24, warning: .24, arrow: .22,
  "wood-step": .23, "quill-line": .29, "stage-crash": .58, "ink-seam": .51,
  "margin-impact": .52, "page-release": .48, "binding-slam": .45, entrance: .55,
  summon: .4, petals: .26, bloom: .32,
};

const gaps: Partial<Record<Sample, number>> = {
  spit: .25, warning: .63, kusarigama: .155, hit: .105, death: .14, impact: .125, heal: .38,
  pickup: .09, coin: .11, hover: .095, hurt: .17, confirm: .065,
};

export class Effects {
  private buffer?: AudioBuffer;
  private readonly request = new AbortController();
  private readonly voices = new Set<AudioBufferSourceNode>();
  private readonly readyAt = new Map<Sample, number>();
  private pending?: { sample: Sample; gain: number; at: number };

  constructor(private ctx: AudioContext, private bus: GainNode) {
    const { signal } = this.request;
    void decode(ctx, file, signal).then(buffer => {
      if (signal.aborted) return;
      this.buffer = buffer;
      if (this.pending && ctx.currentTime - this.pending.at < .25)
        this.play(this.pending.sample, this.pending.gain);
      this.pending = undefined;
    }).catch(error => {
      if (!signal.aborted) console.warn("Could not decode effects", error);
    });
  }

  action(kind: SpecialCueKind, seed = 0) {
    if (isFusion(kind)) {
      for (const layer of duets[kind]) this.play(...layer);
      return;
    }
    const side = seed % 2 ? 1 : -1;
    const pan = kind === "pistols" ? side * .28 : kind === "katana" ? side * .16 : 0;
    const pitch = kind === "pistols" ? 1 + side * .065
      : kind === "katana" || kind === "kusarigama" || kind === "wood-step" || kind === "porcelain"
        ? 1 + .031 * (seed % 5 - 2) : 1;
    this.play(kind, levels[kind] ?? .37, pitch, 0, pan);
  }

  play(sample: Sample, gain: number, pitch = 1, delay = 0, pan = 0) {
    const now = this.ctx.currentTime;
    if (!this.buffer) {
      this.pending = { sample, gain, at: now };
      return;
    }
    // Leave headroom for attack warnings and story cues under heavy load.
    if (this.voices.size >= (gain < .2 ? 12 : 24) || now < (this.readyAt.get(sample) ?? 0)) return;
    this.readyAt.set(sample, now + (gaps[sample] ?? .043));
    const [offset, duration] = sprite[sample];
    const source = this.ctx.createBufferSource();
    const volume = this.ctx.createGain();
    source.buffer = this.buffer;
    source.playbackRate.value = pitch;
    volume.gain.value = gain;
    source.connect(volume);
    const stereo = pan && this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : undefined;
    if (stereo) {
      stereo.pan.value = pan;
      volume.connect(stereo).connect(this.bus);
    } else volume.connect(this.bus);
    this.voices.add(source);
    source.onended = () => {
      source.disconnect();
      volume.disconnect();
      stereo?.disconnect();
      this.voices.delete(source);
    };
    source.start(now + delay, offset, duration);
  }

  clear() {
    for (const source of this.voices) source.stop();
    this.voices.clear();
    this.readyAt.clear();
    this.pending = undefined;
  }

  dispose() {
    this.request.abort();
    this.clear();
    this.buffer = undefined;
  }
}

function isFusion(kind: SpecialCueKind): kind is FusionId {
  return Object.hasOwn(duets, kind);
}
