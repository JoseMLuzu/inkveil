import { specialKey } from "./character-config";

export class Input {
  keys = new Set<string>();
  constructor(
    onKey: (key: string) => void,
    onBlur: () => void,
    captureGameKeys: () => boolean,
  ) {
    window.addEventListener("keydown", (e) => {
      const movementOrBurst = e.code === specialKey.code || e.code.startsWith("Arrow") || e.code.startsWith("Shift");
      if (movementOrBurst && !captureGameKeys()) return;
      if (movementOrBurst || e.code === "F3") e.preventDefault();
      const firstPress = !this.keys.has(e.code) && !e.repeat;
      this.keys.add(e.code);
      if (firstPress) onKey(e.code);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    window.addEventListener("blur", () => {
      this.keys.clear();
      onBlur();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.keys.clear();
        onBlur();
      }
    });
  }
  axis() {
    let x =
      Number(this.keys.has("KeyD") || this.keys.has("ArrowRight")) -
      Number(this.keys.has("KeyA") || this.keys.has("ArrowLeft"));
    let z =
      Number(this.keys.has("KeyS") || this.keys.has("ArrowDown")) -
      Number(this.keys.has("KeyW") || this.keys.has("ArrowUp"));
    const n = Math.hypot(x, z) || 1;
    return { x: x / n, z: z / n };
  }
}
