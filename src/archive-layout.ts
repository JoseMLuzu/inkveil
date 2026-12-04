import { clamp } from "./config";

export const archivePageWidth = 52;
export const archivePageDepth = 46.8;

// El origen de la ilustración está arriba a la izquierda, como el de la imagen.
export function archivePoint(u: number, v: number) {
  return { x: (u - 0.5) * archivePageWidth, z: (v - 0.5) * archivePageDepth };
}

// Se usa la huella inferior de cada pila pintada para resolver los contactos.
export const archiveStacks = [
  { ...archivePoint(0.374, 0.158), radius: 1.12 },
  { ...archivePoint(0.064, 0.666), radius: 1.16 },
  { ...archivePoint(0.634, 0.872), radius: 1.33 },
] as const;

export function clearOfStacks(x: number, z: number, radius: number) {
  return archiveStacks.every(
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
) {
  let x = clamp(body.x + dx, -wall, wall);
  let z = clamp(body.z + dz, -wall, wall);
  for (const stack of archiveStacks) {
    const reach = stack.radius + radius;
    const offsetX = x - stack.x;
    const offsetZ = z - stack.z;
    const distance = Math.hypot(offsetX, offsetZ);
    if (distance >= reach) continue;
    let nx = distance > 0 ? offsetX / distance : 1;
    let nz = distance > 0 ? offsetZ / distance : 0;
    if (steer && dx * nx + dz * nz < 0) {
      // Al llegar de frente, rodea la esquina en vez de quedarse empujando.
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
  body.z = clamp(z, -wall, wall);
}

export function stackRayDistance(
  x: number,
  z: number,
  dx: number,
  dz: number,
  radius: number,
) {
  let distance = Infinity;
  for (const stack of archiveStacks) {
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
