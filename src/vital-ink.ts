import { vitalInk } from "./ink-config";
import type { Player } from "./player";

/** Presupuesto compartido por todas las armas sobre una ventana móvil de un segundo. */
export class VitalInk {
  private readonly credits: { time: number; hp: number }[] = [];
  private spent = 0;

  heal(player: Player, damage: number, time: number) {
    if (player.hp <= 0 || player.hp >= player.maxHp || damage <= 0) return;
    while (this.credits.length && this.credits[0].time <= time - 1 + 1e-9)
      this.spent -= this.credits.shift()!.hp;
    const hp = Math.min(
      player.maxHp - player.hp,
      damage * vitalInk.fraction,
      vitalInk.capPerSecond - this.spent,
    );
    if (hp < 1e-9) return;
    player.hp += hp;
    this.spent += hp;
    const latest = this.credits.at(-1);
    if (latest?.time === time) latest.hp += hp;
    else this.credits.push({ time, hp });
  }

  reset() {
    this.credits.length = 0;
    this.spent = 0;
  }
}
