import { C, clamp } from "./config";
import { archivePoint } from "./archive-layout";

const ramp = (time: number, start: number, duration: number) =>
  clamp((time - start) / duration, 0, 1);

export const archiveSites = [
  { ...archivePoint(0.21, 0.33), text: "AQUÍ FALTAN NOMBRES" },
  { ...archivePoint(0.82, 0.32), text: "LO QUE AÚN RECUERDAS" },
  { ...archivePoint(0.79, 0.69), text: "DEVUELVE LA ÚLTIMA PÁGINA" },
] as const;

export const archiveAge = (time: number) =>
  ramp(time, C.duration / 2 - 15, 108);
export const archiveLift = (time: number) => ramp(time, C.bossAt - 48, 42);

export function archiveBrush(time: number, enteredAt: number | undefined) {
  const age = enteredAt === undefined ? -1 : time - enteredAt;
  return {
    reveal: ramp(age, 0, 1.45),
    opacity: age < 0 ? 0 : 1 - ramp(age, 2.4, 6.2),
  };
}

export function memoryVisibility(
  x: number,
  z: number,
  site: { x: number; z: number },
) {
  const near = clamp((5.8 - Math.hypot(site.x - x, site.z - z)) / 2.4, 0, 1);
  return near * near * (3 - 2 * near);
}
