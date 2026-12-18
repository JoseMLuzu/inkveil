import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import art from "../src/assets/flower.json";
import { FlowerPose } from "../src/flower-motion";
import { bosses } from "../src/boss-motion";
import { bossRules as rules, techniques } from "../src/boss-config";

test("The new flower preserves visible height and mirrors around the planted toe", () => {
  const png = readFileSync("public/assets/enemies/bosses/Flor_Marchita/" + art.archivo);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [...art.lienzoPx, 6]);
  for (const sign of [-1, 1]) {
    const p = new FlowerPose().sample(0, 0, sign, false);
    assert.ok(Math.abs(p.sy * art.altoVisiblePx / art.lienzoPx[1] - bosses.jardin_de_tinta.size) < 1e-6);
    assert.equal(p.x + sign * (506/1024 - .5) * p.sx, 0);
    assert.equal(p.y + (.5 - 1521/1536) * p.sy, 0);
  }
});

test("Petals open before release, jumps land on cue and thorns keep a grounded pivot", () => {
  const p = new FlowerPose();
  const at = (id: number, time: number) => p.sample(10, .2, 1, false, id, time);
  for (let i = 0; i < 3; i++) {
    assert.ok(at(3, techniques[3].hit + i * rules.waveGap - .1).flare > .6);
    const start = techniques[4].hit + i * rules.stepGap;
    assert.ok(at(4, start + rules.jump/2).lift > 1);
    assert.ok(at(4, start + rules.jump).lift < 1e-6);
  }
  const held = {...at(5, .4)};
  assert.equal(held.lift, 0);
  assert.ok(held.sweep * at(5, 1.25).sweep < 0);
  assert.deepEqual({...at(5, .4)}, held);
  assert.equal(p.sample(10, .2, 1, true, 4, .82).lift, 0);
  assert.equal(at(3, rules.resumeWalk[3]).flare, 0);
});
