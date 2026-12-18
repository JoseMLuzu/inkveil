import manifest from "./assets/garden-sprites.json";
import { clamp } from "./config";
import { garden, gardenRules } from "./garden-config";

// Cell bounds include transparent padding. Use visible height, not collider size.
export const gardenFrames = garden.map(spec => {
  const art = manifest.enemigos.find(item => item.nombre === spec.nombre)!;
  const { celda, anclaPx, cajaVisiblePx, altoVisibleAnterior } = art;
  return {
    tile: celda.x / celda.ancho + 3 * celda.y / celda.alto,
    anchorX: anclaPx[0] / celda.ancho,
    anchorY: anclaPx[1] / celda.alto,
    size: altoVisibleAnterior * celda.alto / cajaVisiblePx.alto,
  };
});

export class GardenMotion {
  stride = 0;
  wind = 0;
  strike = 0;
  lift = 0;
  opening = 0;

  sample(id: number, walk: number, age?: number, dormant = false, reduced = false) {
    const s = garden[id];
    const phase = walk * 500 * Math.PI / s.msMovimiento;
    this.stride = reduced || dormant || age !== undefined ? 0 : Math.sin(phase);
    this.wind = dormant ? .78 : 0;
    this.strike = this.lift = this.opening = 0;
    if (age === undefined) return this;

    const elapsed = age - s.aviso;
    const progress = clamp(age / s.aviso, 0, 1);
    if (id === 4) {
      // The shell outlives the enemy. Keep its two halves open after hatching.
      this.opening = .28 * progress ** 4 + .72 * clamp(elapsed / s.activo, 0, 1);
      this.stride = reduced ? 0 : Math.sin(age * (6 + age * 1.8)) * progress;
      return this;
    }
    this.wind = progress ** 2 * (1 - clamp(elapsed / .09, 0, 1));
    if (elapsed >= 0 && elapsed < s.activo) {
      const travel = elapsed / s.activo;
      this.strike = Math.sin(Math.PI * Math.sqrt(travel));
      if (id === 5 && !reduced) this.lift = .85 * Math.sin(Math.PI * travel);
    } else if (elapsed >= s.activo) {
      const recovery = id === 5 ? gardenRules.rest : .22;
      this.wind = .36 * Math.sin(Math.PI * clamp((elapsed - s.activo) / recovery, 0, 1));
    }
    if (reduced) {
      this.wind *= .5;
      this.strike *= .4;
    }
    return this;
  }
}
