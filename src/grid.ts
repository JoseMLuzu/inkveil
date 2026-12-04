import type { Enemy } from "./types";
// Se reconstruye una vez por paso; cada proyectil consulta solo celdas vecinas.
export class SpatialGrid {
  cells = new Map<number, Enemy[]>();
  size = 3;
  key(x: number, z: number) {
    return (x + 64) * 128 + z + 64;
  }
  rebuild(enemies: Enemy[]) {
    for (const c of this.cells.values()) c.length = 0;
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      const k = this.key(
        Math.floor(e.x / this.size),
        Math.floor(e.z / this.size),
      );
      let a = this.cells.get(k);
      if (!a) {
        a = [];
        this.cells.set(k, a);
      }
      a.push(e);
    }
  }
  query(x: number, z: number, r: number, visit: (e: Enemy) => void) {
    for (
      let a = Math.floor((x - r) / this.size);
      a <= Math.floor((x + r) / this.size);
      a++
    )
      for (
        let b = Math.floor((z - r) / this.size);
        b <= Math.floor((z + r) / this.size);
        b++
      ) {
        const c = this.cells.get(this.key(a, b));
        if (c) for (const e of c) if (e.hp > 0) visit(e);
      }
  }
}
