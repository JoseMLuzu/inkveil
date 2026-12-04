import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import art from "../src/assets/arco-tinta-viva.json";
import { bowChargePose, formationTile } from "../src/bow-formation";
import { rangedInkWeapons } from "../src/ranged-ink-config";

test("el arco recorre los seis dibujos en la primera carga y vuelve a empezar para la segunda", () => {
  const { windup, shotGap } = rangedInkWeapons.bow;
  assert.equal(windup, art.formation.baseChargeSeconds);
  assert.equal(shotGap, art.formation.secondArrowFormationSeconds);
  for (const [start, duration, fired] of [
    [0, windup, 0],
    [windup, shotGap, 1],
  ]) {
    assert.deepEqual(bowChargePose(start, fired), { progress: 0, frame: 0 });
    assert.deepEqual(
      Array.from(
        { length: 6 },
        (_, i) =>
          bowChargePose(start + (duration * (i + 0.5)) / 6, fired).frame,
      ),
      [0, 1, 2, 3, 4, 5],
    );
  }
});

test("el atlas coherente y los modelos conservan dimensiones y transparencia", async () => {
  const base = new URL(
    "../public/assets/weapons/arco-tinta-viva/",
    import.meta.url,
  );
  const {
    columns,
    rows,
    frameSize: [width, height],
  } = art.formation;
  const assets = [
    ...art.bows.models,
    art.arrow,
    { file: "gota-a-flecha.png", size: [width * columns, height * rows] },
  ];
  for (const { file, size } of assets) {
    const png = await readFile(new URL(file, base));
    assert.deepEqual(
      [png.readUInt32BE(16), png.readUInt32BE(20), png[25]],
      [...size, 6],
    );
  }
  for (let frame = 0; frame < 6; frame++) {
    const rect = formationTile(frame);
    const column = frame % columns;
    const row = rows - 1 - Math.floor(frame / columns);
    assert.ok(
      rect.u > column / columns && rect.u + rect.width < (column + 1) / columns,
    );
    assert.ok(rect.v > row / rows && rect.v + rect.height < (row + 1) / rows);
  }
});
