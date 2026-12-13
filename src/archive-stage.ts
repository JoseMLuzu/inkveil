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

export const archiveSketches = [
  { x: -10.4, z: 4.6, text: "LA LLAVE SIGUE DENTRO", tilt: -.25 },
  { x: 11, z: -3.8, text: "ALGUIEN ESPERA", tilt: .19 },
] as const;

// Pure sampling lets the wings settle back onto their drawing after the
// reader passes, without any timers or previous-run state.
export function mothPose(time: number, near: number, index: number) {
  const phase = index * 2.4;
  const angle = phase + time * .93;
  const spread = .64 + .28 * (index % 3) + near * (1.3 + .54 * Math.sin(angle));
  const heading = phase + near * Math.sin(angle * .81) * .97;
  return {
    x: Math.cos(heading) * spread,
    z: Math.sin(heading) * spread,
    height: .08 + near * (1.34 + .36 * Math.sin(angle * 3)),
    heading: heading + Math.PI / 2,
    flap: .25 + .16 * Math.sin(time * 2.7 + phase) + near * (.33 + .59 * Math.sin(time * 20 + phase)),
  };
}
