export const titleScenes = ["pilgrim", "garden", "manuscript"] as const;
export type TitleScene = typeof titleScenes[number];

const storageKey = "inkveil.title-scene.v1";
type SceneStorage = Pick<Storage, "getItem" | "setItem">;

export function titleSessionStorage(): SceneStorage | undefined {
  try { return window.sessionStorage; }
  catch { return undefined; }
}

/** Advance only on entering the cover, never when rerendering its controls. */
export class TitleRotation {
  private index = 0;

  constructor(private readonly storage?: SceneStorage) {
    try {
      const stored = Number(storage?.getItem(storageKey));
      if (Number.isInteger(stored) && stored >= 0 && stored < titleScenes.length)
        this.index = stored;
    } catch {
      // Session storage can be disabled for local HTML files.
    }
  }

  get next(): TitleScene {
    return titleScenes[this.index];
  }

  enter(): TitleScene {
    const scene = this.next;
    this.index = (this.index + 1) % titleScenes.length;
    try { this.storage?.setItem(storageKey, String(this.index)); }
    catch { /* Rotation still works for the current page. */ }
    return scene;
  }
}
