import art from "./assets/arco-disco-impactos.json";

export type RangedImpactKind = "arrow" | "cut" | "disc";

export type RangedImpact = {
  kind: RangedImpactKind;
  x: number;
  z: number;
  height: number;
  angle: number;
  at: number;
  level: number;
};

export const rangedImpactTuning = {
  capacity: 24,
  reducedCapacity: 8,
  lifetime: art.durationMs / 1000,
  frameTime: art.frameDurationMs / 1000,
  frameCount: art.frameCount,
  frameSize: art.frameSize,
  arrowPivots: art.arrowPivots,
  discPivot: art.discPivot,
};

export function rangedImpactFrame(age: number) {
  const { frameTime, frameCount } = rangedImpactTuning;
  if (age < 0) return undefined;
  const frame = Math.floor((age + 1e-9) / frameTime);
  return frame < frameCount ? frame : undefined;
}
