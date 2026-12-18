import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SideWalk } from "../src/side-walk";
import { AtlasAnimation } from "../src/atlas-motion";
import { characters } from "../src/character-config";
import { C } from "../src/config";
import data from "../src/assets/marcha.json";

const heroes = ["peregrino", "el_borrado", "la_cronista", "el_cartografo"] as const;
test("Side walks match the six poses, pivots and nominal pace of each hero", () => {
  for (const [i,id] of heroes.entries()) {
    const clip = data.clips[i];
    assert.equal(clip.nombre, characters[id].name);
    const png = readFileSync(new URL("../public/assets/player/marcha/" + i + ".png", import.meta.url));
    assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20),png[25]], [1536,1024,6]);
    const speed = C.speed * characters[id].movement;
    const dt = clip.duracionMs / 1000;
    for (const steps of [1, 4, 12]) {
      const walk = new SideWalk(id);
      for (const [frame,[x,y]] of clip.pivotes.entries()) {
        assert.equal(walk.index, frame);
        assert.deepEqual(walk.frame.anchor, { x:x/512, y:y/512 });
        for (let j=0; j<steps; j++) walk.advance(dt/steps, speed*dt/steps);
      }
      assert.equal(walk.index, 0);
      walk.advance(.17, 3);
      assert.ok(walk.index <= 2);
      walk.reset();
      assert.equal(walk.index, 0);
    }
  }
});

test("Side frames follow distance, mirror on turns and release the mirror at idle", () => {
  const motion = new AtlasAnimation("la_cronista");
  motion.advance(.14,.42,0);
  assert.equal(motion.frame().sourceRect.x, 0);
  motion.advance(.14,-.42,0);
  assert.equal(motion.frame().sourceRect.x,512);
  assert.ok(motion.flip);
  assert.equal(motion.frame().anchor.x,280/512);
  motion.advance(.016,0,0);
  assert.equal(motion.clip,"idle_left");
  assert.equal(motion.flip,false);
  motion.advance(.016,-.096,0);
  assert.equal(motion.frame().sourceRect.x,0);
});
