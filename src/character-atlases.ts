import cartographerSide from "/assets/player/marcha/3.png?url";
import front from "/assets/player/el-cartografo/frente.png?url";
import profile from "/assets/player/el-cartografo/derecha.png?url";
import back from "/assets/player/el-cartografo/espalda.png?url";
import idleFront from "/assets/player/el-borrado/idle_front.png?url";
import idleBack from "/assets/player/el-borrado/idle_back.png?url";
import idleLeft from "/assets/player/el-borrado/idle_left.png?url";
import idleRight from "/assets/player/el-borrado/idle_right.png?url";
import walkFront from "/assets/player/el-borrado/walk_front.png?url";
import walkBack from "/assets/player/el-borrado/walk_back.png?url";
import walkRight from "/assets/player/marcha/1.png?url";
import cronistaIdleFront from "/assets/player/la-cronista/idle_front.png?url";
import cronistaIdleBack from "/assets/player/la-cronista/idle_back.png?url";
import cronistaIdleLeft from "/assets/player/la-cronista/idle_left.png?url";
import cronistaIdleRight from "/assets/player/la-cronista/idle_right.png?url";
import cronistaWalkFront from "/assets/player/la-cronista/walk_front.png?url";
import cronistaWalkBack from "/assets/player/la-cronista/walk_back.png?url";
import cronistaWalkRight from "/assets/player/marcha/2.png?url";
import type { AtlasCharacterId, AtlasClip } from "./atlas-motion";
import { preloadImage } from "./image-preload";

const urls: Record<AtlasCharacterId, Record<AtlasClip, string>> = {
  el_cartografo: {
    idle_front: front, idle_back: back, idle_left: profile, idle_right: profile,
    walk_front: front, walk_back: back, walk_left: cartographerSide, walk_right: cartographerSide,
  },
  el_borrado: {
    idle_front: idleFront,
    idle_back: idleBack,
    idle_left: idleLeft,
    idle_right: idleRight,
    walk_front: walkFront,
    walk_back: walkBack,
    walk_left: walkRight,
    walk_right: walkRight,
  },
  la_cronista: {
    idle_front: cronistaIdleFront,
    idle_back: cronistaIdleBack,
    idle_left: cronistaIdleLeft,
    idle_right: cronistaIdleRight,
    walk_front: cronistaWalkFront,
    walk_back: cronistaWalkBack,
    walk_left: cronistaWalkRight,
    walk_right: cronistaWalkRight,
  },
};
const loading = new Map<AtlasCharacterId, Promise<Map<AtlasClip, HTMLImageElement>>>();

export function prepareCharacterAtlases(id: AtlasCharacterId) {
  const cached = loading.get(id);
  if (cached) return cached;
  const sheets = Object.entries(urls[id]) as [AtlasClip, string][];
  const pending = Promise.all(sheets.map(async ([clip, url]) => [clip, await preloadImage(url)] as const))
    .then((images) => new Map(images))
    .catch((error) => {
      loading.delete(id);
      throw error;
    });
  loading.set(id, pending);
  return pending;
}
