import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Box3, Mesh, MeshStandardMaterial, Vector3 } from "three";
import { C } from "../src/config";
import {
  facingArt,
  facingForMotion,
  gaitAt,
  idle,
  idleUV,
  walk,
  walkCycle,
  walkFrame,
  walkStart,
  walkUV,
} from "../src/peregrino-animation";

test("el reposo usa poses propias y refleja la vista lateral", async () => {
  const sheet = await readFile(
    new URL(
      "../public/assets/player/direcciones/idle-poses.png",
      import.meta.url,
    ),
  );
  assert.deepEqual(
    [sheet.readUInt32BE(16), sheet.readUInt32BE(20), sheet[25]],
    [idle.columns * idle.cell, idle.cell, 6],
  );
  assert.deepEqual(idleUV("left"), idleUV("right"));
  assert.ok(idleUV("down").u < idleUV("left").u);
  assert.ok(idleUV("left").u < idleUV("up").u);
});

test("las tres hojas del Peregrino conservan transparencia y seis celdas", async () => {
  const base = new URL("../public/assets/player/direcciones/", import.meta.url);
  const sheets = await Promise.all(
    ["front", "side", "back"].map((view) =>
      readFile(new URL(`walk-${view}.png`, base)),
    ),
  );
  for (const sheet of sheets) {
    assert.deepEqual(
      [sheet.readUInt32BE(16), sheet.readUInt32BE(20), sheet[25]],
      [walk.columns * walk.cell, walk.rows * walk.cell, 6],
    );
  }
  const stride = C.speed * walk.frameSeconds;
  for (let i = 0; i < walk.frames; i++) {
    assert.equal(walkFrame(stride * (i + 0.5)), i);
    const rect = walkUV(i);
    assert.ok(rect.u > (i % 3) / 3 && rect.u + rect.width < ((i % 3) + 1) / 3);
    const row = i < 3 ? 1 : 0;
    assert.ok(rect.v > row / 2 && rect.v + rect.height < (row + 1) / 2);
  }
  assert.equal(walkFrame(stride * 6.5), 0);
  assert.equal(walkFrame(walkStart), 1);
});

test("el Peregrino conserva la orientación al detenerse y elige el eje dominante", () => {
  assert.equal(facingForMotion(0, -1, "down"), "up");
  assert.equal(facingForMotion(0, 1, "up"), "down");
  assert.equal(facingForMotion(-1, 0, "down"), "left");
  assert.equal(facingForMotion(1, 0, "left"), "right");
  assert.equal(facingForMotion(0.1, -0.3, "right"), "up");
  assert.equal(facingForMotion(-0.5, -0.5, "left"), "left");
  assert.equal(facingForMotion(-0.5, -0.5, "up"), "up");
  assert.equal(facingForMotion(-0.47, -0.5, "left"), "left");
  assert.equal(facingForMotion(-0.5, -0.47, "up"), "up");
  assert.equal(facingForMotion(-0.4, -0.5, "left"), "up");
  assert.equal(facingForMotion(0, 0, "up"), "up");
  assert.equal(facingArt.up.sheet, "back");
  assert.equal(facingArt.left.sheet, facingArt.right.sheet);
  assert.equal(facingArt.left.flipX, false);
  assert.equal(facingArt.right.flipX, true);
});

test("la marcha alterna dos apoyos y repite su fase con la distancia", () => {
  assert.equal(gaitAt(0).plant, 1);
  assert.equal(gaitAt(walkCycle / 2).plant, 1);
  assert.equal(gaitAt(walkCycle / 4).plant, -1);
  assert.ok(gaitAt(walkCycle / 4).sway > 0);
  assert.ok(gaitAt(walkCycle * 0.75).sway < 0);
  assert.ok(Math.abs(gaitAt(walkCycle).sway - gaitAt(0).sway) < 1e-8);
});

test("el GLB real carga con controles, geometría y materiales emisivos integrados", async () => {
  const buffer = await readFile(
    new URL("../src/assets/ultima-luz.glb", import.meta.url),
  );
  const data = buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  );
  const gltf = await new GLTFLoader().parseAsync(data, "");
  for (const name of [
    "UL_Root",
    "UL_Head",
    "UL_Flame",
    "UL_Arm_L",
    "UL_Arm_R",
    "UL_Leg_L",
    "UL_Leg_R",
    "UL_ScarfTail",
  ]) {
    assert.ok(gltf.scene.getObjectByName(name), name);
  }
  const size = new Box3().setFromObject(gltf.scene).getSize(new Vector3());
  assert.ok(size.y > 3 && size.y < 5);
  let triangles = 0,
    glowingFlame = 0;
  gltf.scene.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    triangles +=
      (node.geometry.index?.count ?? node.geometry.attributes.position.count) /
      3;
    const materials = Array.isArray(node.material)
      ? node.material
      : [node.material];
    if (
      node.name.startsWith("Flame") &&
      materials.some(
        (m) =>
          m instanceof MeshStandardMaterial &&
          m.emissiveIntensity > 0 &&
          m.emissive.getHex() !== 0,
      )
    )
      glowingFlame++;
  });
  assert.ok(triangles > 20000 && triangles < 30000);
  assert.ok(glowingFlame >= 3);
  assert.equal(gltf.cameras.length, 0);
});
