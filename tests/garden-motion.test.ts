import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import manifest from "../src/assets/garden-sprites.json";
import { garden } from "../src/garden-config";
import { gardenFrames, GardenMotion } from "../src/garden-motion";

test("The shared garden atlas preserves every visible height and ground pivot", () => {
  const image = readFileSync("public/assets/enemies/garden/atlas.png");
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20), image[25]], [1536, 1024, 6]);
  assert.equal(gardenFrames.length, 6);
  for (const spec of garden) {
    const frame = gardenFrames[spec.id];
    const art = manifest.enemigos[frame.tile];
    assert.equal(art.nombre, spec.nombre);
    assert.equal(frame.tile, spec.id);
    assert.deepEqual([frame.anchorX, frame.anchorY], [.5, 463 / 512]);
    assert.ok(Math.abs(frame.size * art.cajaVisiblePx.alto / 512 - art.altoVisibleAnterior) < 1e-6);
  }
});

test("The graft signals before firing and the bud opens into a spent shell", () => {
  const motion = new GardenMotion();
  const fire = garden[2].aviso;
  assert.equal(motion.sample(2, 0, fire).wind, 1);
  assert.equal(motion.sample(2, 0, fire).strike, 0);
  assert.ok(motion.sample(2, 0, fire + .06).strike > .9);
  const hatch = garden[4].aviso;
  assert.equal(motion.sample(4, 0, 0).opening, 0);
  assert.ok(motion.sample(4, 0, hatch).opening < .5);
  assert.equal(motion.sample(4, 0, hatch + garden[4].activo).opening, 1);
  assert.equal(motion.sample(0, 0).opening, 0);
});

test("The scarecrow jumps only during its active attack and respects reduced motion", () => {
  const pose = new GardenMotion();
  const peak = garden[5].aviso + garden[5].activo / 2;
  assert.equal(pose.sample(5, .3, undefined, true).stride, 0);
  assert.ok(pose.sample(5, 0, peak).lift > .84);
  assert.equal(pose.sample(5, 0, peak, false, true).lift, 0);
  assert.equal(pose.sample(5, 0, peak + .5).lift, 0);
});
