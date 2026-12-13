import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/model";
import { C } from "../src/config";
import { shoot } from "../src/combat";
import { spawnEnemy } from "../src/enemies";
import { CameraFollow, renderX, renderZ, sampleRenderMotion } from "../src/render-motion";

const frame = (time: number, x: number, z = 0) => ({ x, z, time, sickleAngle: 0 });

test("Camera follows a steady run at the same distance across refresh rates", () => {
  const g = new Game();
  const positions = [30, 60, 120, 144].map(hz => {
    const camera = new CameraFollow();
    for (let tick = 0; tick <= hz; tick++) {
      camera.sample(g.player, frame(tick / hz, C.speed * tick / hz), false);
    }
    return camera.x;
  });
  assert.ok(positions[0] < C.speed && positions[0] > C.speed - .5);
  for (const x of positions) assert.ok(Math.abs(x - positions[0]) < 1e-9);
});

test("Camera lag stays bounded during a dash, freezes and resets with the player", () => {
  const g = new Game();
  const camera = new CameraFollow();
  camera.sample(g.player, frame(0, 0), false);
  const dash = frame(.1, 3, 3);
  camera.sample(g.player, dash, false);
  assert.ok(Math.hypot(camera.x - 3, camera.z - 3) < .79);
  const x = camera.x;
  camera.sample(g.player, dash, false);
  assert.equal(camera.x, x);
  camera.sample(g.player, dash, true);
  assert.equal(camera.x, 3);
  g.restart();
  camera.sample(g.player, frame(0, 0), false);
  assert.deepEqual([camera.x, camera.z], [0, 0]);
});

test("Enemies, projectiles and attracted drops share the same visual step without changing collision positions", () => {
  const g = new Game();
  g.restart();
  g.spawn = 999;
  spawnEnemy(g, 0);
  Object.assign(g.enemies[0], { x: 8, z: 8 });
  shoot(g, -6, -6, 4, 5, 2);
  g.drop(.8, .8, "xp", 1);
  g.step(C.step, { x: 0, z: 0 });
  const pose = frame(0, 0);
  const blend = sampleRenderMotion(g, .5, pose);
  for (const item of [g.enemies[0], g.shots[0], g.pickups[0]]) {
    const { x, z, previousX, previousZ } = item;
    assert.notEqual(previousX, x);
    assert.notEqual(previousZ, z);
    assert.equal(renderX(item, blend), (previousX! + x) / 2);
    assert.equal(renderZ(item, blend), (previousZ! + z) / 2);
    assert.deepEqual([item.x, item.z], [x, z]);
  }
  g.state = "paused";
  assert.equal(sampleRenderMotion(g, .1, pose), 1);
  g.restart();
  spawnEnemy(g, 0);
  shoot(g, 1, 1, 4, 5, 2);
  for (const item of [g.enemies[0], g.shots[0]]) {
    assert.equal(renderX(item, 0), item.x);
    assert.equal(renderZ(item, 0), item.z);
  }
});
