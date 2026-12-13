import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Game } from "../src/model";
import { InkRibbons } from "../src/ink-ribbons";
import { pageStrokes, cutStrokes, manuscriptStrokes } from "../src/special-strokes";

for (const id of ["peregrino", "el_borrado", "la_cronista"] as const) {
  test(`${id} brush strokes freeze with simulation time and clear after the cast`, () => {
    const g = new Game();
    g.restart(undefined, id);
    g.ultimateCharge = 100;
    assert.ok(g.burst({ x: 1, z: 0 }));
    const scene = new T.Scene();
    const brush = new InkRibbons(scene);
    const mesh = scene.children[0] as T.Mesh<T.InstancedBufferGeometry>;
    const sample = (age: number) => {
      brush.reset(age);
      const { tachadura, narrativeField } = g.abilities;
      if (g.blankPage) pageStrokes(brush, g.blankPage, age);
      if (tachadura) cutStrokes(brush, tachadura, age);
      if (narrativeField) manuscriptStrokes(brush, narrativeField, age);
      brush.commit();
      return ["startPoint", "bend", "endPoint", "brush"].flatMap(name => {
        const attr = mesh.geometry.getAttribute(name);
        return Array.from(attr.array.slice(0, mesh.geometry.instanceCount * attr.itemSize));
      });
    };
    const at = id === "peregrino" ? .6 : id === "el_borrado" ? 1.41 : 2.6;
    const peak = sample(at);
    assert.ok(peak.length && peak.every(Number.isFinite));
    assert.deepEqual(sample(at), peak);
    assert.notDeepEqual(sample(at + .05), peak);
    assert.deepEqual(sample(4), []);
    assert.equal(mesh.visible, false);
    brush.dispose();
    assert.equal(scene.children.length, 0);
  });
}
