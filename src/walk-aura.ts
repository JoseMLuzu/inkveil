import * as T from "three";
import type { CharacterId } from "./character-config";

const trailScale = 2.75;
const shoulder = { peregrino: .80, el_borrado: .73, la_cronista: .33, el_cartografo: .85 };

// Keep the particles independent of the body material and the combat effects.
export class WalkAura {
  private readonly ink: T.CanvasTexture;
  private readonly particles = Array.from({ length: 7 }, () =>
    new T.Sprite(new T.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false })));
  private start = 0;
  private heading = 0;

  constructor(private readonly up: number, root: T.Group) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.ellipse(16, 16, 15, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    this.ink = new T.CanvasTexture(canvas);
    for (const sprite of this.particles) {
      sprite.visible = false;
      sprite.renderOrder = -1;
      root.add(sprite);
    }
  }

  draw(id: CharacterId, time: number, heading: number) {
    if (!heading && !this.heading) return;
    if (heading !== this.heading) this.start = time;
    this.heading = heading;
    const paper = id === "la_cronista" || id === "el_cartografo";
    const age = (time - this.start) * 1.9;
    for (let i = 0; i < this.particles.length; i++) {
      const sprite = this.particles[i];
      const phase = age - i / this.particles.length;
      sprite.visible = !!heading && phase >= 0;
      if (!sprite.visible) continue;
      const v = phase % 1;
      const mat = sprite.material;
      const map = paper ? null : this.ink;
      if (mat.map !== map) {
        mat.map = map;
        mat.needsUpdate = true;
      }
      mat.color.setHex(paper ? 0xf5dbac : 0x291623);
      mat.opacity = (1 - v) * .9;
      mat.rotation = paper ? v * 5 + i : 0;
      sprite.scale.set(paper ? .16 : .082, paper ? .08 : .15, 1);
      sprite.position.set(-heading * trailScale * (.31 + .4 * v),
        trailScale * Math.max(.035, shoulder[id] - .53 * v * v - .07 * Math.sin(i * 37)) / this.up, 0);
    }
  }

  dispose() {
    this.ink.dispose();
    for (const sprite of this.particles) {
      sprite.material.dispose();
      sprite.removeFromParent();
    }
  }
}
