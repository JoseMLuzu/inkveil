import { clamp } from "./config";

export const archivePageWidth = 52;
export const archivePageDepth = 46.8;

// The illustration uses the upper-left corner as its origin.
export function archivePoint(u: number, v: number) {
  return { x: (u - 0.5) * archivePageWidth, z: (v - 0.5) * archivePageDepth };
}

// Use the footprint at the base of each painted pile for collision checks.
export const archiveStacks = [
  { ...archivePoint(0.374, 0.158), radius: 1.12 },
  { ...archivePoint(0.064, 0.666), radius: 1.16 },
  { ...archivePoint(0.634, 0.872), radius: 1.33 },
] as const;

export type Obstacles = readonly { x: number; z: number; radius: number }[] & { readonly halfDepth?: number };
// The curtain and the apron frame a shallow rectangular stage.
export const stageBounds = { halfDepth: 12.5, width: 64, centerZ: -6.4 };
export const gardenBasin = { ...archivePoint(.46, .43), radius: 6.38 };
export const scenarios = {
  archivo_olvidado: {
    name: "El Archivo Olvidado", spawn: { x: 0, z: 0 }, obstacles: archiveStacks,
    victory: "El Archivo vio el alba",
  },
  jardin_de_tinta: {
    name: "El Jardín de Tinta", spawn: archivePoint(.48, .63), obstacles: [gardenBasin],
    victory: "El jardín floreció al alba",
  },
  teatro_marionetas: {
    name: "El Teatro de las Marionetas", spawn: { x: 0, z: -9.5 },
    obstacles: Object.assign([], { halfDepth: stageBounds.halfDepth }) as Obstacles,
    victory: "Los hilos se rompieron al alba",
  },
} as const;
export type ScenarioId = keyof typeof scenarios;

export function clearOfStacks(x: number, z: number, radius: number, obstacles: Obstacles = archiveStacks) {
  return Math.abs(z) <= (obstacles.halfDepth ?? Infinity) && obstacles.every(
    (stack) => Math.hypot(x - stack.x, z - stack.z) >= stack.radius + radius,
  );
}

export function moveAroundStacks(
  body: { x: number; z: number },
  dx: number,
  dz: number,
  radius: number,
  wall: number,
  steer = false,
  obstacles: Obstacles = archiveStacks,
) {
  let x = clamp(body.x + dx, -wall, wall);
  const depth = obstacles.halfDepth ?? wall;
  let z = clamp(body.z + dz, -depth, depth);
  for (const stack of obstacles) {
    const reach = stack.radius + radius;
    const offsetX = x - stack.x;
    const offsetZ = z - stack.z;
    const distance = Math.hypot(offsetX, offsetZ);
    if (distance >= reach) continue;
    let nx = distance > 0 ? offsetX / distance : 1;
    let nz = distance > 0 ? offsetZ / distance : 0;
    if (steer && dx * nx + dz * nz < 0) {
      // Slide around the corner on a head-on collision.
      const side = dx * nz - dz * nx < -1e-5 ? -1 : 1;
      const angle = (side * Math.hypot(dx, dz) * 0.63) / reach;
      const cos = Math.cos(angle),
        sin = Math.sin(angle);
      [nx, nz] = [nx * cos + nz * sin, nz * cos - nx * sin];
    }
    x = stack.x + nx * reach;
    z = stack.z + nz * reach;
  }
  body.x = clamp(x, -wall, wall);
  body.z = clamp(z, -depth, depth);
}

export function stackRayDistance(
  x: number,
  z: number,
  dx: number,
  dz: number,
  radius: number,
  obstacles: Obstacles = archiveStacks,
) {
  let distance = obstacles.halfDepth && dz
    ? Math.max(0, (Math.sign(dz) * obstacles.halfDepth - z) / dz)
    : Infinity;
  for (const stack of obstacles) {
    const offsetX = stack.x - x,
      offsetZ = stack.z - z;
    const projected = offsetX * dx + offsetZ * dz;
    const square =
      (stack.radius + radius) ** 2 - (offsetX * dz - offsetZ * dx) ** 2;
    if (projected > 0 && square >= 0)
      distance = Math.min(distance, Math.max(0, projected - Math.sqrt(square)));
  }
  return distance;
}
