import { activePassives } from "./passive-config";
import type { Player } from "./player";

export class VitalInk {
  private kills = 0;

  onKill(player: Player) {
    if (++this.kills < activePassives.vitalInk.values[0]) return 0;
    this.kills = 0;
    if (player.hp <= 0) return 0;
    const healed = Math.min(1, player.maxHp - player.hp);
    player.hp += healed;
    return healed;
  }

  reset() {
    this.kills = 0;
  }
}
