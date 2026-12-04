import { hurt } from "./combat";
import { P } from "./config";
import { segmentDistanceSq } from "./enemy-clips";
import { kusarigama } from "./ink-config";
import type { Game } from "./model";
import { power } from "./player";

const epsilon = 1e-8;
const turn = Math.PI * 2;
const { art } = kusarigama;
export const sickleBladeOut =
  ((art.pivotY - art.bladeY) * art.scale) / art.frameSize;
export const sickleBladeSide =
  ((art.bladeX - art.pivotX) * art.scale) / art.frameSize;

export function kusarigamaRadius(g: Game, radius: number) {
  return radius * (1 + (g.build.passives.range ?? 0) * P.range);
}

export function updateKusarigama(
  g: Game,
  dt: number,
  previous: { x: number; z: number },
) {
  const owned = g.build.weapons.kusarigama;
  if (!owned || g.player.hp <= 0) return;

  const level = kusarigama.levels[owned - 1];
  const radius = kusarigamaRadius(g, level.radius);
  const start = g.kusarigamaAngle;
  const rotation =
    dt * level.angularSpeed * (1 + (g.build.passives.haste ?? 0) * P.haste);
  g.kusarigamaAngle = (start + rotation) % turn;

  const { x, z, flame } = g.player;
  const dx = x - previous.x;
  const dz = z - previous.z;
  const travel = Math.hypot(dx, dz);
  const reach = radius + Math.hypot(sickleBladeOut, sickleBladeSide);
  const steps = Math.max(
    1,
    Math.ceil((travel + rotation * reach) / kusarigama.sweepSpacing),
  );
  const multiplier = power(flame);

  for (let blade = 0; blade < level.blades; blade++) {
    const initialAngle = start + blade * Math.PI;
    const startCos = Math.cos(initialAngle);
    const startSin = Math.sin(initialAngle);
    let lastX =
      previous.x +
      startCos * (radius + sickleBladeOut) -
      startSin * sickleBladeSide;
    let lastZ =
      previous.z +
      startSin * (radius + sickleBladeOut) +
      startCos * sickleBladeSide;

    for (let step = 1; step <= steps; step++) {
      const fraction = step / steps;
      const angle = initialAngle + rotation * fraction;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const centerX = previous.x + dx * fraction;
      const centerZ = previous.z + dz * fraction;
      const handleX = centerX + cos * radius;
      const handleZ = centerZ + sin * radius;
      const bladeX = handleX + cos * sickleBladeOut - sin * sickleBladeSide;
      const bladeZ = handleZ + sin * sickleBladeOut + cos * sickleBladeSide;
      // Las celdas se consultan alrededor de cada tramo. El margen cubre el radio del jefe.
      const queryRadius = level.chainDamage ? reach + 2.8 : 2.8;
      const aim = angle + Math.PI / 2;
      g.grid.query(
        level.chainDamage ? centerX : bladeX,
        level.chainDamage ? centerZ : bladeZ,
        queryRadius,
        (enemy) => {
          const bladeContact =
            (enemy.ink?.sickleBladeAt ?? 0) <= g.time + epsilon &&
            segmentDistanceSq(lastX, lastZ, bladeX, bladeZ, enemy.x, enemy.z) <=
              (enemy.radius + kusarigama.bladeWidth) ** 2;
          if (bladeContact) {
            (enemy.ink ??= {}).sickleBladeAt = g.time + kusarigama.hitInterval;
            hurt(g, enemy, level.damage * multiplier, "ink-hit");
            g.addInkImpact(
              "kusarigama",
              enemy.x,
              enemy.z,
              aim,
              1.24,
              kusarigama.cutFrames * kusarigama.cutFrameTime,
            );
          }
          if (
            !level.chainDamage ||
            enemy.hp <= 0 ||
            (enemy.ink?.sickleChainAt ?? 0) > g.time + epsilon ||
            segmentDistanceSq(
              centerX,
              centerZ,
              handleX,
              handleZ,
              enemy.x,
              enemy.z,
            ) >
              (enemy.radius + kusarigama.chainWidth) ** 2
          )
            return;
          (enemy.ink ??= {}).sickleChainAt = g.time + kusarigama.hitInterval;
          hurt(g, enemy, level.chainDamage * multiplier, "ink-hit");
          if (!bladeContact)
            g.addInkImpact(
              "kusarigama",
              enemy.x,
              enemy.z,
              aim,
              0.84,
              kusarigama.cutFrames * kusarigama.cutFrameTime,
            );
        },
      );
      lastX = bladeX;
      lastZ = bladeZ;
    }
  }
}
