import { C } from "./config";
import { moveAroundStacks, type Obstacles } from "./archive-layout";
import { characters, playerRadius, type CharacterId } from "./character-config";
export const makePlayer = (characterId: CharacterId = "peregrino") => ({
  characterId,
  x: 0,
  z: 0,
  hp: characters[characterId].health,
  maxHp: characters[characterId].health,
  damageBonus: 1,
  movementBonus: 1,
  magnetBonus: 1,
  invincible: 0,
});
export type Player = ReturnType<typeof makePlayer>;
export const weaponScale = (p: Player) => characters[p.characterId].weaponDamage * p.damageBonus;
export const weaponPower = (p: Player) => C.basePower * weaponScale(p);
export function updatePlayer(
  p: Player,
  dt: number,
  axis: { x: number; z: number },
  speedScale = 1,
  movementLocked = false,
  obstacles?: Obstacles,
) {
  const n = Math.max(1, Math.hypot(axis.x, axis.z));
  if (!movementLocked) {
    moveAroundStacks(
      p,
      (axis.x / n) * C.speed * speedScale * dt,
      (axis.z / n) * C.speed * speedScale * dt,
      playerRadius,
      C.arena - 1,
      false, obstacles,
    );
  }
  p.invincible = Math.max(0, p.invincible - dt);
}
