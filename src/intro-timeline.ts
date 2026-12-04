import { clamp } from "./config";
import metadata from "./assets/pluma-gota.json";

export const introArt = metadata;
export const impactAt = metadata.timeline.impact[0];
const end = metadata.duration + 0.65;
const revealAt = metadata.timeline.impact[1] + 0.1;

function progress(time: number, [start, finish]: number[]) {
  return clamp((time - start) / (finish - start), 0, 1);
}

const mix = (from: number, to: number, t: number) => from + (to - from) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

export function introPose(time: number) {
  const track = metadata.timeline;
  const entry = smooth(progress(time, track.entry));
  const tilt = smooth(progress(time, track.tipDown));
  const exit = smooth(progress(time, track.retreat));
  const tipX = mix(mix(400, 0, entry), 480, exit);
  const tipY = mix(mix(-475, -210, entry), -530, exit);
  const fall = progress(time, track.fall);
  const bead = progress(time, track.bead);
  const reveal = smooth(progress(time, [revealAt, end - 0.18]));
  let drop;
  if (bead > 0 && time < track.fall[0]) {
    drop = {
      frame: bead < 0.45 ? 0 : 1,
      x: tipX,
      y: tipY,
      width: mix(17, 31, smooth(bead)),
      top: true,
      opacity: 1,
    };
  } else if (time >= track.fall[0] && time < impactAt) {
    const frame = fall < 0.43 ? 2 : 3;
    const [left, top, right, bottom] = metadata.dropFrames[1].trimBox;
    const width = 32;
    const y = mix(
      -210 + (width * (bottom - top)) / (right - left),
      0,
      fall ** 2,
    );
    drop = { frame, x: 0, y, width, top: false, opacity: 1 };
  } else if (time >= impactAt) {
    const splash = progress(time, track.impact);
    const frame = splash < 1 ? 4 : 5;
    const width = mix(73, 161, 1 - (1 - splash) ** 3);
    drop = {
      frame,
      x: 0,
      y: 13,
      width,
      top: false,
      opacity: 1 - reveal * 0.93,
    };
  }
  return {
    tipX,
    tipY,
    rotation: mix(0.12, metadata.quill.downwardRotationRad, tilt),
    quill: time < track.retreat[1],
    drop,
    reveal,
  };
}

export class IntroTimeline {
  elapsed = 0;

  advance(dt: number) {
    const previous = this.elapsed;
    this.elapsed = Math.min(end, previous + clamp(dt, 0, 0.1));
    return previous < impactAt && this.elapsed >= impactAt;
  }

  get done() {
    return this.elapsed >= end;
  }
}
