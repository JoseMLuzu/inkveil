import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { AttackMarks } from "../src/attack-marks";
import { enemyTuning } from "../src/enemy-clips";
import { C } from "../src/config";
import { gardenRules } from "../src/garden-config";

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
