import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import art from "../src/assets/exp-fragments.json";
import { xpFragmentIndex, xpFragments } from "../src/xp-fragments";

test("los tres fragmentos conservan la transparencia y dimensiones declaradas", async () => {
  for (const asset of art.assets) {
    const path = new URL(
      `../public/assets/pickups/${asset.file}`,
      import.meta.url,
    );
    const png = await readFile(path);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], asset.size);
    assert.equal(png[25], 6);
  }
});

test("los valores actuales y los acumulados seleccionan el fragmento correspondiente", () => {
  assert.deepEqual(
    [5, 9, 10, 12, 22, 39, 40, 150].map(xpFragmentIndex),
    [0, 0, 1, 1, 1, 1, 2, 2],
  );
  assert.ok(xpFragments[0].height < xpFragments[1].height);
  assert.ok(xpFragments[1].height < xpFragments[2].height);
});
