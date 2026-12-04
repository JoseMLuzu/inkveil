export const PISTOL_HEIGHT = 1.09;
export const PISTOL_SPEED = 23;
export const PISTOL_SHIFT_TIME = 0.15;
export const pistolBarrels = [0, 1] as const;
export const pistolCompanionSlots = [
  { x: -1.04, z: -2.13 },
  { x: 1.04, z: -2.13 },
] as const;
export type PistolBarrel = (typeof pistolBarrels)[number];

const mountGap = 1.49;
const barrelLength = 0.58;
type GroundPoint = { x: number; z: number };

export interface PistolBarrelAim {
  angle: number;
  reach: number;
}

export interface PistolAim {
  angle: number;
  barrels: [PistolBarrelAim, PistolBarrelAim];
}

export interface PistolFlash extends GroundPoint, PistolBarrelAim {
  at: number;
}

export function angleDifference(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function pistolMount(player: GroundPoint, barrel: PistolBarrel) {
  return {
    x: player.x + (barrel === 0 ? -mountGap : mountGap),
    z: player.z + 0.1,
  };
}

export function idlePistolAim(angle: number): PistolBarrelAim {
  return { angle, reach: barrelLength };
}

export function aimPistol(
  player: GroundPoint,
  target: GroundPoint,
  barrel: PistolBarrel,
  fallback: number,
): PistolBarrelAim {
  const mount = pistolMount(player, barrel);
  const dx = target.x - mount.x;
  const dz = target.z - mount.z;
  const distance = Math.hypot(dx, dz);
  return {
    angle: distance > 1e-5 ? Math.atan2(dz, dx) : fallback,
    reach: Math.min(barrelLength, distance * 0.72),
  };
}

export function pistolMuzzle(
  player: GroundPoint,
  aim: PistolBarrelAim,
  barrel: PistolBarrel,
) {
  const mount = pistolMount(player, barrel);
  return {
    x: mount.x + Math.cos(aim.angle) * aim.reach,
    z: mount.z + Math.sin(aim.angle) * aim.reach,
  };
}
