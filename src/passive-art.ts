import magnet from "/assets/passives/atraccion.png?url";
import haste from "/assets/passives/velocidad_ataque.png?url";
import range from "/assets/passives/trazo_amplio.png?url";
import vitality from "/assets/passives/vitalidad.png?url";
import vitalInk from "/assets/passives/tinta_vital.png?url";
import damage from "/assets/passives/tinta_concentrada.png?url";
import movement from "/assets/passives/paso_ligero.png?url";
import persistence from "/assets/passives/tinta_persistente.png?url";
import knockback from "/assets/passives/impacto_pesado.png?url";
import critical from "/assets/passives/trazo_certero.png?url";
import type { ActivePassiveId } from "./passive-config";
import { preloadImage } from "./image-preload";

const icons: Record<ActivePassiveId, string> = { magnet, haste, range, vitality, vitalInk, damage, movement, persistence, knockback, critical };

export function passiveArtwork(id: ActivePassiveId) {
  return `<img class="passive-icon" src="${icons[id]}" alt="" decoding="async" draggable="false">`;
}

export function preloadPassiveArtwork() {
  return Promise.allSettled(Object.values(icons).map(preloadImage));
}
