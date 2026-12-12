import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import manifest from "../src/assets/specials.json";
import { narrativePose, specialTile, tachaduraPose } from "../src/special-animation";
import type { SpecialClip } from "../src/special-animation";

test("All special atlas cells keep their original coordinates, alpha and anchors", () => {
  for (const [clip, frames] of Object.entries(manifest.clips)) {
    const file = readFileSync(new URL(`../public/assets/player/specials/${clip}.png`, import.meta.url));
    const width = file.readUInt32BE(16);
    const height = file.readUInt32BE(20);
    assert.deepEqual([width, height, file[25]], [960, 640, 6]);
    assert.equal(frames.length, 6);
    for (const [i, frame] of frames.entries()) {
      const tile = specialTile(clip as SpecialClip, i, width, height);
      const mirrored = specialTile(clip as SpecialClip, i, width, height, true);
      assert.equal(frame.sourceRect.x, i % 3 * manifest.sourceCell);
      assert.equal(frame.sourceRect.y, Math.floor(i / 3) * manifest.sourceCell);
      assert.ok(tile.u > i % 3 / 3);
      assert.ok(tile.v > (i < 3 ? 0.5 : 0));
      assert.ok(tile.u + tile.width < (i % 3 + 1) / 3);
      assert.ok(tile.v + tile.height < (i < 3 ? 1 : 0.5));
      assert.equal(tile.anchorY, frame.anchor.y);
      assert.equal(mirrored.anchorX, 1 - tile.anchorX);
      assert.equal(mirrored.width, -tile.width);
    }
  }
  assert.equal(specialTile("tachadura_cast", 2, 960, 640).anchorX, 0.86);
});

test("Tachadura samples three separate travel poses and simultaneous rupture in both effects modes", () => {
  for (const reduced of [false, true]) {
    assert.equal(tachaduraPose(.24, reduced).smear, false);
    for (const [index, at] of [.35, .60, .85].entries()) {
      assert.equal(tachaduraPose(at, reduced).leg, index);
      assert.equal(tachaduraPose(at, reduced).body, 2);
    }
    assert.equal(tachaduraPose(1.02, reduced).smear, false);
    assert.ok(tachaduraPose(1.299, reduced).burst < 0);
    assert.ok(tachaduraPose(1.3, reduced).burst >= 0);
    assert.ok(tachaduraPose(1.9, reduced).fade < 1e-6);
  }
});

test("Ultima Palabra draws margins before writing and dissolves after the last drop", () => {
  assert.equal(narrativePose(.12, false).effect, 0);
  assert.equal(narrativePose(.45, false).effect, 1);
  assert.equal(narrativePose(.65, false).effect, 2);
  assert.equal(narrativePose(1.0, false).effect, 3);
  assert.equal(narrativePose(1.0, true).effect, 2);
  assert.equal(narrativePose(2.45, true).effect, 4);
  assert.equal(narrativePose(3.10, true).effect, -1);
});
