import art from "./assets/arco-tinta-viva.json";
import { clamp } from "./config";
import { rangedInkWeapons } from "./ranged-ink-config";

export const bowFormation = art.formation;

export function bowChargePose(age: number, arrowsReleased: number) {
  const spec = rangedInkWeapons.bow;
  const elapsed = arrowsReleased ? age - spec.windup : age;
  const duration = arrowsReleased ? spec.shotGap : spec.windup;
  const progress = clamp(elapsed / duration, 0, 1);
  const frame = Math.min(
    bowFormation.frames - 1,
    Math.floor(progress * bowFormation.frames),
  );
  return { progress, frame };
}

export function formationTile(frame: number) {
  const {
    columns,
    rows,
    frameSize: [width, height],
  } = bowFormation;
  const padX = 0.5 / width;
  const padY = 0.5 / height;
  return {
    u: ((frame % columns) + padX) / columns,
    v: (rows - 1 - Math.floor(frame / columns) + padY) / rows,
    width: (1 - padX * 2) / columns,
    height: (1 - padY * 2) / rows,
  };
}
