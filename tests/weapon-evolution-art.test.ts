import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import art from "../src/assets/weapon-evolutions.json";

test("las láminas recortadas comparten celdas RGBA y declaran dos bocas por nivel", async () => {
  for (const family of [
    "katana",
    "pistols",
    "brush",
    "inkwell",
    "seal",
    "kusarigama",
    "sickle-blades",
  ]) {
    const png = await readFile(
      new URL(
        `../public/assets/weapons/evoluciones/${family}.png`,
        import.meta.url,
      ),
    );
    assert.deepEqual(
      [png.readUInt32BE(16), png.readUInt32BE(20), png[25]],
      [art.columns * art.cell, art.rows * art.cell, 6],
    );
  }
  assert.equal(art.muzzles.length, 5);
  for (const pair of art.muzzles) {
    assert.equal(pair.length, 2);
    for (const [x, y] of pair) {
      assert.ok(x > 0.5 && x < 1);
      assert.ok(y > 0 && y < 1);
    }
  }
});
