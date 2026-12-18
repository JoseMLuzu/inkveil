import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { AttackMarks } from "../src/attack-marks";
import { dashTravel, enemySpecs, enemyTuning, Kind } from "../src/enemy-clips";
import { scenarios } from "../src/archive-layout";
import { C } from "../src/config";
import { gardenRules } from "../src/garden-config";

test("A reversed charge projects the clipped sweep onto the stage floor", () => {
  const scene = new T.Scene();
  const batch = new AttackMarks(scene);
  const mesh = scene.children[0] as T.InstancedMesh;
  const attack = { x: 2, z: -10, dx: -.6, dz: -.8 };
  const travel = dashTravel(attack, scenarios.teatro_marionetas.obstacles);
  const radius = enemySpecs[Kind.tachon].radius + enemyTuning.tachon.hitPadding;
  batch.draw(attack.x, attack.z, radius, .5, travel, Math.atan2(attack.dz, attack.dx));
  batch.commit();
  const transform = new T.Matrix4();
  mesh.getMatrixAt(0, transform);
  const midpoint = new T.Vector3().setFromMatrixPosition(transform);
  const direction = new T.Vector3(1, 0, 0).transformDirection(transform);
  const end = midpoint.addScaledVector(direction, travel/2);
  assert.ok(Math.abs(end.z + 12.5) < 1e-5);
  assert.ok(Math.abs(end.x - (attack.x + attack.dx*travel)) < 1e-5);
  const mark = mesh.geometry.getAttribute("mark");
  assert.ok(Math.abs(mark.getX(0)*mark.getZ(0) - travel) < 1e-5);
  assert.equal(mark.getY(0), .5);
  batch.dispose();
  assert.equal(scene.children.length, 0);
});

test("Circular and fan marks reuse the same allocation and clear on the next frame", () => {
  const scene = new T.Scene();
  const batch = new AttackMarks(scene);
  const mesh = scene.children[0] as T.InstancedMesh;
  const buffer = mesh.geometry.getAttribute("mark");
  for (let i = 0; i < C.enemyCap; i++)
    for (const angle of gardenRules.spread) batch.draw(i, 0, gardenRules.needleRadius, .4, 5, angle);
  for (let i = 0; i < enemyTuning.devorador.cap; i++) batch.draw(i, 0, 2, 1.1);
  batch.commit();
  assert.ok(buffer.count >= mesh.count);
  assert.equal(buffer.getY(mesh.count - 1), 1);
  batch.begin();
  assert.equal(mesh.count, 0);
  batch.draw(0, 0, 3, -.1);
  batch.commit();
  assert.equal(buffer.getX(0), 0);
  assert.equal(buffer.getY(0), 0);
  assert.equal(buffer.getZ(0), 3);
  assert.equal(mesh.geometry.getAttribute("mark"), buffer);
  batch.dispose();
});
