import parchment from "/assets/cards/parchment.png?url";
import neutral from "/assets/cards/neutral.png?url";
import sealed from "/assets/cards/sealed.png?url";
import { preloadImage } from "./image-preload";

export function prepareCardArtwork(root: HTMLElement) {
  for (const [kind, url] of Object.entries({ parchment, neutral, sealed })) {
    root.style.setProperty(`--card-${kind}`, `url("${url}")`);
    void preloadImage(url).catch(() => {});
  }
}
