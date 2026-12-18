import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import art from "../src/assets/binder.json";
import { BinderPose } from "../src/binder-motion";
import { bossRules, techniques } from "../src/boss-config";
import { bosses } from "../src/boss-motion";

test("The binder mirrors at the foot anchor above the trailing thread", () => {
  const png = readFileSync("public/assets/enemies/bosses/Encuadernador/" + art.archivo);
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [...art.lienzoPx, 6]);
  for (const facing of [-1, 1]) {
    const p = new BinderPose().sample(0, 0, facing, true);
    assert.equal(p.x + facing * (650/1254 - .5) * p.sx, 0);
    assert.equal(p.y + (.5 - 1209/1254) * p.sy, 0);
    assert.ok(Math.abs(p.sy * 1233/1254 - bosses.archivo_olvidado.size) < 1e-6);
  }
});

test("The binder winds up the needle, shuts the covers and throws the loose sheets", () => {
  const pose = new BinderPose();
  const at = (id: number, offset: number) => pose.sample(0, 0, 1, false, id, techniques[id].hit + offset);
  const held = {...at(0, -.3)};
  assert.ok(held.reach < 0 && at(0, 0).reach > 1);
  assert.ok(at(1, -.3).flare > 0 && at(1, 0).flare < 0);
  assert.ok(at(2, -.3).sweep < 0 && at(2, 0).sweep > 0);
  assert.deepEqual({...at(0, -.3)}, held);
  for (const id of [0, 1, 2]) {
    const walk = {...pose.sample(2, .15, -1, false)};
    assert.deepEqual({...pose.sample(2, .15, -1, false, id, bossRules.resumeWalk[id])}, walk);
    const reduced = pose.sample(2, .15, 1, true, id, techniques[id].hit);
    assert.equal(reduced.lift, 0);
    assert.equal(reduced.angle, 0);
    assert.equal(reduced.stride, 0);
  }
});
