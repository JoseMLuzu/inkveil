import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PreviewMotion } from "../src/atlas-motion";
import manifest from "../src/assets/el-borrado.json";

test("The eight Borrado atlases match the registered frames and cycle lengths", () => {
  assert.equal(Object.keys(manifest.clips).length, 8);
  for (const [id, clip] of Object.entries(manifest.clips)) {
    const png = readFileSync(new URL(`../public/assets/player/el-borrado/${id}.png`, import.meta.url));
    assert.equal(png.readUInt32BE(16), manifest.atlasCell * 3);
    assert.equal(png.readUInt32BE(20), manifest.atlasCell * 2);
    assert.equal(png[25], 6);
    assert.equal(clip.frames.length, 6);
    assert.equal(clip.frames.reduce((sum, frame) => sum + frame.durationMs, 0), id.startsWith("idle") ? 1080 : 600);
    for (const [i, { sourceRect, anchor }] of clip.frames.entries()) {
      assert.equal(sourceRect.x, i % 3 * manifest.sourceCell);
      assert.equal(sourceRect.y, Math.floor(i / 3) * manifest.sourceCell);
      assert.ok(anchor.x > 0 && anchor.x < 1 && anchor.y > 0 && anchor.y < 1);
    }
  }
});

test("The preview preserves walk phase as it turns and idles at the movement boundary", () => {
  const motion = new PreviewMotion("el_borrado");
  assert.equal(motion.clip, "idle_front");
  for (let i = 0; i < 3; i++) motion.step(.05, 1, 0);
  assert.equal(motion.clip, "walk_right");
  assert.equal(motion.frame().sourceRect.x, 512);

  motion.step(.01, 0, -1);
  assert.equal(motion.clip, "walk_back");
  assert.equal(motion.frame().sourceRect.x, 512);
  motion.step(.01, -1, 0);
  assert.equal(motion.clip, "walk_left");
  motion.step(.01, 0, 1);
  assert.equal(motion.clip, "walk_front");
  assert.equal(motion.frame(true).sourceRect.x, 0);

  for (let i = 0; i < 45; i++) motion.step(.05, -1, 0);
  assert.equal(motion.clip, "idle_left");
  const boundary = motion.x;
  motion.step(.05, -1, 0);
  assert.equal(motion.x, boundary);
  assert.equal(motion.clip, "idle_left");
  motion.step(.02, 0, -1);
  motion.step(.02, 0, 0);
  assert.equal(motion.clip, "idle_back");
});
