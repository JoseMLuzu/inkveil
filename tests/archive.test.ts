import assert from "node:assert/strict";
import { test } from "node:test";
import { C } from "../src/config";
import { Game } from "../src/model";
import {
  archiveAge,
  archiveBrush,
  archiveLift,
  archiveSites,
  archiveSketches,
  mothPose,
  memoryVisibility,
} from "../src/archive-stage";
import {
  archiveStacks,
  clearOfStacks,
  moveAroundStacks,
  stackRayDistance,
} from "../src/archive-layout";
import { archiveElevation, makeArchiveRelief } from "../src/archive-depth";

test("The Archive progresses in stages and the brushstroke follows the actual boss arrival", () => {
  assert.equal(archiveAge(0), 0);
  assert.ok(archiveAge(C.duration / 2 + 12) > 0);
  assert.equal(archiveLift(C.duration / 2), 0);
  assert.equal(archiveLift(C.bossAt - 3), 1);
  assert.deepEqual(archiveBrush(C.bossAt, undefined), {
    reveal: 0,
    opacity: 0,
  });
  const g = new Game(() => 0.4);
  g.restart();
  g.time = C.bossAt;
  g.step(C.step, { x: 0, z: 0 });
  assert.ok(g.bossSpawned);
  assert.equal(g.bossEnteredAt, g.time);
  assert.equal(archiveBrush(g.time, g.bossEnteredAt).reveal, 0);
  assert.ok(archiveBrush(g.time + 0.5, g.bossEnteredAt).reveal > 0);
  assert.equal(archiveBrush(g.time + 12, g.bossEnteredAt).opacity, 0);
  g.restart();
  assert.equal(g.bossEnteredAt, undefined);
});

test("Memories fade in nearby and the piles leave the center open", () => {
  const site = archiveSites[0];
  assert.equal(memoryVisibility(site.x, site.z, site), 1);
  assert.ok(memoryVisibility(site.x + 4.5, site.z, site) > 0);
  assert.equal(memoryVisibility(site.x + 6, site.z, site), 0);
  assert.ok(clearOfStacks(0, 0, 5));
  const { x, z, radius } = archiveStacks[0];
  const body = { x: x - radius - 0.4, z };
  moveAroundStacks(body, 0.2, 0, 0.32, C.arena - 1);
  assert.ok(Math.abs(body.x - (x - radius - 0.32)) < 1e-9);
  moveAroundStacks(body, 0.1, 0.1, 0.32, C.arena - 1);
  assert.ok(
    body.z > z && Math.hypot(body.x - x, body.z - z) >= radius + 0.32 - 1e-9,
  );
  const enemy = { x: x - radius - 0.4, z };
  moveAroundStacks(enemy, 0.15, 0, 0.4, C.arena - 0.5, true);
  assert.ok(Math.abs(enemy.z - z) > 0.01);
  assert.ok(
    Math.abs(stackRayDistance(x - 5, z, 1, 0, 0.45) - (5 - radius - 0.45)) <
      1e-9,
  );
});

test("Relief keeps the center flat and raises the three illustrated landmarks", () => {
  assert.equal(archiveElevation(0.5, 0.5), 0);
  for (const [u, v] of [
    [0.14, 0.165],
    [0.855, 0.154],
    [0.918, 0.745],
  ])
    assert.ok(archiveElevation(u, v) > 1);
  const relief = makeArchiveRelief();
  const normal = relief.getAttribute("normal");
  const edge = 12 * 73 + 9;
  assert.ok(normal.getY(edge) > 0.8 && normal.getY(edge) < 0.999);
  relief.dispose();
});

test("The hidden sketches are reachable, and their moths only take flight nearby", () => {
  for (const site of archiveSketches) {
    assert.ok(clearOfStacks(site.x, site.z, 1));
    assert.equal(memoryVisibility(0, 0, site), 0);
    const near = memoryVisibility(site.x, site.z, site);
    for (let i = 0; i < 3; i++) {
      const rest = mothPose(4, 0, i);
      const flight = mothPose(4, near, i);
      assert.ok(flight.height > rest.height + .8);
      assert.ok(Math.hypot(flight.x, flight.z) > Math.hypot(rest.x, rest.z));
      assert.deepEqual(mothPose(4, near, i), flight);
      assert.equal(mothPose(14, 0, i).height, rest.height);
    }
  }
});
