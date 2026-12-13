import { C, clamp } from "./config";
import { moveAroundStacks, type Obstacles } from "./archive-layout";
import { characters, playerRadius, type CharacterId } from "./character-config";
export const makePlayer = (characterId: CharacterId = "peregrino") => ({
  characterId,
  x: 0,
  z: 0,
  hp: characters[characterId].health,
  maxHp: characters[characterId].health,
  flame: 75,
  invincible: 0,
});
export type Player = ReturnType<typeof makePlayer>;
export const power = (flame: number) => 0.65 + (0.75 * flame) / 100;
export const weaponPower = (p: Player) => power(p.flame) * characters[p.characterId].weaponDamage;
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
  p.flame = clamp(p.flame + (p.flame < 16 ? 2.2 : -C.flameDrain) * dt, 0, 100);
}
