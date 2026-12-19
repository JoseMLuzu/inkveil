import { hurt } from "./combat";
import { passiveValue } from "./passive-config";
import { segmentDistanceSq } from "./enemy-clips";
import { kusarigama } from "./ink-config";
import type { Game } from "./model";
import { weaponPower } from "./player";

const epsilon = 1e-8;
const turn = Math.PI * 2;
const { art } = kusarigama;
export const sickleBladeOut =
  ((art.pivotY - art.bladeY) * art.scale) / art.frameSize;
export const sickleBladeSide =
  ((art.bladeX - art.pivotX) * art.scale) / art.frameSize;

export function updateKusarigama(
  g: Game,
  dt: number,
  previous: { x: number; z: number },
) {
  const owned = g.build.weapons.kusarigama;
  if (!owned || g.player.hp <= 0) return;

  const level = kusarigama.levels[owned - 1];
  const radius = level.radius;
  const bladeScale = 1 + g.stat("range");
  const bladeOut = sickleBladeOut * bladeScale;
  const bladeSide = sickleBladeSide * bladeScale;
  const start = g.kusarigamaAngle;
  const rotation =
    dt * level.angularSpeed / g.weaponIntervalScale;
  g.kusarigamaAngle = (start + rotation) % turn;

  if (start > g.kusarigamaAngle) g.relic.orbitCopies = undefined;
  function strike(enemy: import("./types").Enemy, amount:number) {
    g.feedback.special("kusarigama", g.time);
    hurt(g,enemy,amount,"ink-hit",true,criticalChance);
    const id=enemy.id;
    for (const copy of (g.relic.orbitCopies ??= g.relic.plan(g, enemy))) {
      g.relic.after(g,copy,0,()=>{
        if(enemy.id===id && enemy.hp>0 && g.build.weapons.kusarigama)
          hurt(g,enemy,amount*copy.ratio,"ink-hit");
      });
    }
  }
  const { x, z } = g.player;
  const dx = x - previous.x;
  const dz = z - previous.z;
  const travel = Math.hypot(dx, dz);
  const reach = radius + Math.hypot(bladeOut, bladeSide);
  const steps = Math.max(
    1,
    Math.ceil((travel + rotation * reach) / kusarigama.sweepSpacing),
  );
  const multiplier = weaponPower(g.player) * (1 + passiveValue(g.build.passives, "damage"));
  const criticalChance = g.stat("critical");

  for (let blade = 0; blade < level.blades; blade++) {
    const initialAngle = start + blade * Math.PI;
    const startCos = Math.cos(initialAngle);
    const startSin = Math.sin(initialAngle);
    let lastX =
      previous.x +
      startCos * (radius + bladeOut) -
      startSin * bladeSide;
    let lastZ =
      previous.z +
      startSin * (radius + bladeOut) +
      startCos * bladeSide;

    for (let step = 1; step <= steps; step++) {
      const fraction = step / steps;
      const angle = initialAngle + rotation * fraction;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const centerX = previous.x + dx * fraction;
      const centerZ = previous.z + dz * fraction;
      const handleX = centerX + cos * radius;
      const handleZ = centerZ + sin * radius;
      const bladeX = handleX + cos * bladeOut - sin * bladeSide;
      const bladeZ = handleZ + sin * bladeOut + cos * bladeSide;
      // Query cells around each segment with enough padding for the boss radius.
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
              (enemy.radius + kusarigama.bladeWidth * bladeScale) ** 2;
          if (bladeContact) {
            (enemy.ink ??= {}).sickleBladeAt = g.time + kusarigama.hitInterval;
            strike(enemy,level.damage * multiplier);
            g.addInkImpact(
              "kusarigama",
              enemy.x,
              enemy.z,
              aim,
              1.24 * bladeScale,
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
          strike(enemy,level.chainDamage * multiplier);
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
