import assert from "node:assert/strict";
import test from "node:test";
import { collapse } from "../src/boss-motion";
import { C } from "../src/config";
import { spawnEnemy } from "../src/enemies";
import { Kind } from "../src/enemy-clips";
import { Game } from "../src/model";
import { puppetCast, PuppetCombat, stageRules } from "../src/puppet-combat";
import { PuppetRig, puppetScale } from "../src/puppet-rig";

function fight() {
  const g = new Game(() => 0.4);
  g.restart(undefined, "peregrino", "teatro_marionetas");
  g.bossSpawned = true;
  g.spawn = 100;
  spawnEnemy(g, Kind.boss);
  const boss = g.enemies[0];
  Object.assign(boss, { x: 5, z: -5, timer: 4, hp: boss.maxHp / 2 });
  return { g, boss, puppet: g.bossAttacks.puppet };
}

test("the marionette hangs above the stage, tenses and lands on the crash cue", () => {
  const rig = new PuppetRig();
  const puppet = new PuppetCombat();
  rig.sample(puppet, 1, false);
  assert.equal(rig.anchors.length, 5);
  assert.ok(rig.lift > 1);
  const height = rig.lift;
  const wrists = [rig.anchors[0].clone(), rig.anchors[4].clone()];
  rig.sample(puppet, 1.6, false);
  assert.ok(wrists[0].distanceTo(rig.anchors[0]) > 1);
  assert.ok(wrists[1].distanceTo(rig.anchors[4]) > 1);
  puppet.loose = true;
  puppet.falling = collapse.duracionSegundos - stageRules.breakAt;
  rig.sample(puppet, 1, false);
  assert.ok(rig.lift > height);
  puppet.falling = collapse.duracionSegundos - stageRules.landing;
  rig.sample(puppet, 1, false);
  assert.equal(rig.lift, 0);
  puppet.falling = 0;
  rig.sample(puppet, 2, true);
  assert.equal(rig.lift, 0);
  rig.dispose();
});

test("walking plants alternate boots over the moving ground and holds the pose on pause", () => {
  const rig = new PuppetRig();
  const puppet = new PuppetCombat();
  puppet.loose = true;
  puppet.dx = 1;
  for (const step of [2, 3]) {
    const planted = step % 2;
    puppet.distance = (step + 0.25) * stageRules.stepLength;
    rig.sample(puppet, 4, false);
    const x = rig.feet[planted].x * puppetScale + puppet.distance;
    puppet.distance += 0.5 * stageRules.stepLength;
    rig.sample(puppet, 4.2, false);
    assert.ok(Math.abs(x - (rig.feet[planted].x * puppetScale + puppet.distance)) < 1e-6);
    assert.equal(rig.footHeight[planted], 0);
    assert.ok(rig.footHeight[1 - planted] > 0.5);
    const pose = rig.mesh.skeleton.bones.map((b) => b.matrix.clone());
    rig.sample(puppet, 4.2, false);
    assert.deepEqual(
      rig.mesh.skeleton.bones.map((b) => b.matrix),
      pose,
    );
  }
  rig.dispose();
});

test("the string break freezes with play and produces one non-damaging landing", () => {
  const { g, puppet } = fight();
  const step = () => g.step(C.step, { x: 0, z: 0 });
  for (let n = 0; n < 30; n++) step();
  const remaining = puppet.falling;
  assert.ok(remaining > 0);
  g.state = "paused";
  for (let n = 0; n < 120; n++) step();
  assert.equal(puppet.falling, remaining);
  g.state = "playing";
  for (let n = 0; n < 26; n++) step();
  assert.equal(g.feedback.specials.filter((c) => c.kind === "string-snap").length, 2);
  assert.equal(g.feedback.specials.filter((c) => c.kind === "stage-crash").length, 1);
  assert.equal(g.hitSerial, 0);
  g.restart();
  assert.equal(g.bossAttacks.puppet.falling, 0);
  assert.equal(g.bossAttacks.puppet.lastStep, -Infinity);
  assert.equal(g.feedback.specials.length, 0);
});

test("pursuit resumes without redirecting a rolling mask or moving its telegraph", () => {
  const { g, boss, puppet } = fight();
  puppet.loose = true;
  const cast = (puppet.cast = puppetCast(5, boss, g.player));
  const origin = { ...cast.origin },
    target = { ...cast.end };
  for (let i = 0; i < 90; i++) g.step(C.step, { x: 0, z: 0 });
  assert.equal(puppet.pursuing, true);
  assert.ok(puppet.distance > stageRules.stepLength);
  assert.equal(g.feedback.specials.filter((c) => c.kind === "wood-step").length, 1);
  assert.deepEqual(cast.origin, origin);
  assert.deepEqual(cast.end, target);
});
