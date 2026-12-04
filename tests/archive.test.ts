import assert from "node:assert/strict";
import { test } from "node:test";
import { C } from "../src/config";
import { Game } from "../src/model";
import {
  archiveAge,
  archiveBrush,
  archiveLift,
  archiveSites,
  memoryVisibility,
} from "../src/archive-stage";
import {
  archiveStacks,
  clearOfStacks,
  moveAroundStacks,
  stackRayDistance,
} from "../src/archive-layout";
import { archiveElevation, makeArchiveRelief } from "../src/archive-depth";

test("el Archivo madura por etapas y la pincelada sigue la llegada real del jefe", () => {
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

test("los recuerdos aparecen suavemente cerca y las pilas dejan el centro abierto", () => {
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

test("el relieve conserva el centro plano y eleva los tres hitos ilustrados", () => {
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
