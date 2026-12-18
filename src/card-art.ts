import neutral from "/assets/cards/neutral.png?url";
import { preloadImage } from "./image-preload";

export function prepareCardArtwork(root: HTMLElement) {
  root.style.setProperty("--card-paper", `url("${neutral}")`);
  void preloadImage(neutral).catch(() => {});
}
