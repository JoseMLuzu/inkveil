import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { C } from "../src/config";
import { gardenBasin } from "../src/archive-layout";
import { playerRadius } from "../src/character-config";
import { garden, gardenRules, GardenKind as K } from "../src/garden-config";
import { gardenWave } from "../src/garden-combat";
import { spawnEnemy, updateHordes } from "../src/enemies";
import { Game } from "../src/model";
import { Kind } from "../src/enemy-clips";

function setup() {
  const g = new Game(() => 0.44);
  g.restart(undefined, "peregrino", "jardin_de_tinta");
  g.spawn = 999;
  g.build.weapons = {};
  g.player.x = 0;
  g.player.z = 12;
  return g;
}
function place(g: Game, kind: number, x: number, z = 12) {
  spawnEnemy(g, kind, undefined, { x, z });
  return g.enemies.at(-1)!;
}
function tick(g: Game, n: number) {
  for (let i = 0; i < n; i++) g.step(C.step, { x: 0, z: 0 });
}
test("Garden atlas and preview dimensions match the supplied catalog", () => {
  for (const s of garden)
    for (const [file, w, h] of [
      [s.atlas, 1280, 640],
      [s.fx, 2160, 210 * Math.ceil(s.celdas / 6)],
    ] as const) {
      const png = readFileSync("public/assets/enemies/garden/" + file);
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [w, h, 6]);
    }
});
test("Garden waves use chapter introductions and stop during the flower fight", () => {
  const g = setup();
  for (const s of garden.slice(1)) {
    const r = gardenRules.weights.slice(0, s.id).reduce((a, b) => a + b, 0) + 0.001;
    g.time = s.desde - 0.01;
    assert.equal(gardenWave(g, r), K.blot);
    g.time = s.desde;
    assert.equal(gardenWave(g, r), K.blot + s.id);
  }
  g.spawn = 0;
  g.bossSpawned = true;
  updateHordes(g, C.step);
  assert.equal(g.enemies.length, 0);
  g.bossDead = true;
  updateHordes(g, C.step);
  assert.ok(g.enemies[0].kind >= K.blot);
  g.restart(undefined, "peregrino", "archivo_olvidado");
  g.spawn = 0;
  updateHordes(g, C.step);
  assert.equal(g.enemies[0].kind, Kind.borron);
});
test("Two claws cannot bypass hit protection, pause freezes wind-up", () => {
  const g = setup();
  place(g, K.blot, 0.8);
  place(g, K.blot, -0.8);
  tick(g, 23);
  assert.equal(g.player.hp, 100);
  g.state = "cards";
  tick(g, 200);
  assert.equal(g.player.hp, 100);
  g.state = "playing";
  tick(g, 1);
  assert.equal(g.player.invincible, 0.6);
  tick(g, 50);
  assert.equal(g.player.hp, 92);
});
test("Graft fires three independent thorns along its original aim and they expire", () => {
  const g = setup();
  place(g, K.graft, -5);
  tick(g, 2);
  g.player.z = 19;
  tick(g, 52);
  assert.equal(g.shots.length, 3);
  for (const [i, s] of g.shots.entries()) {
    assert.equal(s.style, "thorn");
    assert.ok(Math.abs(Math.atan2(s.vz, s.vx) - gardenRules.spread[i]) < 1e-6);
    assert.ok(Math.abs(Math.hypot(s.vx, s.vz) - 1.3 * C.speed) < 1e-6);
  }
  tick(g, 121);
  assert.equal(g.shots.length, 0);
});
test("Runner leaves a clipped trail, damages once per crossing and respects thorn cooldown", () => {
  const g = setup();
  const runner = place(g, K.runner, -2.5);
  tick(g, 1);
  g.player.z = 15;
  tick(g, 73);
  assert.equal(g.garden.trails.length, 0);
  tick(g, 2);
  const t = g.garden.trails[0];
  assert.ok(Math.abs(t.tx - t.x - 10 * playerRadius) < 1e-6);
  g.enemies = [];
  g.player.z = 12;
  tick(g, 1);
  assert.equal(g.player.hp, 95);
  g.player.z = 15;
  tick(g, 40);
  g.player.z = 12;
  tick(g, 1);
  assert.equal(g.player.hp, 95);
  tick(g, 25);
  assert.equal(g.player.hp, 95);
  g.player.z = 15;
  tick(g, 1);
  g.player.z = 12;
  tick(g, 1);
  assert.equal(g.player.hp, 90);
  tick(g, 60);
  assert.equal(g.garden.trails.length, 0);
  assert.equal(runner.attack?.hit, false);
});
test("The basin clips charges and the grounded trail follows the actual path", () => {
  const g = setup();
  const x = gardenBasin.x,
    z = gardenBasin.z + gardenBasin.radius;
  g.player.x = x;
  g.player.z = z + 0.4;
  const runner = place(g, K.runner, x, z + 2);
  tick(g, 76);
  assert.ok(Math.abs(runner.z - z - runner.radius) < 1e-6);
  assert.equal(g.garden.trails[0].tz, runner.z);
  assert.equal(g.player.hp, 84);
});
test("Overlapping withered trails apply one slow and clear on exit, death and restart", () => {
  const g = setup();
  place(g, K.vine, -2);
  place(g, K.vine, 2);
  tick(g, 83);
  assert.equal(g.garden.trails.length, 2);
  assert.equal(g.garden.slow, 0.75);
  g.player.z = 16;
  tick(g, 1);
  assert.equal(g.garden.slow, 1);
  g.player.hp = 0;
  tick(g, 1);
  assert.equal(g.garden.trails.length, 0);
  g.restart();
  assert.equal(g.garden.slow, 1);
});
test("Buds hatch once into real blots without kill credit; destroyed buds cannot hatch", () => {
  const g = setup();
  place(g, K.bud, -5);
  const b = place(g, K.bud, 5);
  place(g, K.bud, 7);
  assert.equal(g.enemies.length, 2);
  tick(g, 239);
  b.hp = 0;
  tick(g, 1);
  assert.equal(g.kills, 1);
  assert.equal(g.garden.shells.length, 1);
  assert.equal(g.enemies.length, 3);
  assert.ok(g.enemies.every((e) => e.kind === K.blot && !e.page));
  tick(g, 90);
  assert.equal(g.garden.shells.length, 0);
  assert.equal(g.enemies.length, 3);
});
test("Scarecrow sleeps, jumps once, rests, then pursues and drops the elite manuscript", () => {
  const g = setup();
  const e = place(g, K.scarecrow, -5);
  tick(g, 90);
  assert.equal(e.x, -5);
  assert.equal(e.phase, 0);
  g.player.x = -2;
  tick(g, 81);
  assert.equal(g.player.hp, 82);
  const landed = e.x;
  g.player.x = 2;
  tick(g, 60);
  assert.equal(e.x, landed);
  tick(g, 26);
  assert.ok(e.x > landed);
  e.hp = 0;
  tick(g, 1);
  assert.ok(g.pickups.some((o) => o.kind === "manuscript"));
});

test("Garden manuscript survives a simultaneous level-up and unlocks a shared weapon fusion", () => {
  const g = setup();
  g.build.weapons = { katana: 5, pistols: 5 };
  place(g, K.scarecrow, 0.4).hp = 0;
  tick(g, 1);
  assert.equal(g.manuscript, true);
  assert.equal(g.state, "cards");
  assert.ok(g.choose(0, g.choiceToken));
  assert.equal(g.state, "fusion");
  const choice = g.cards.findIndex(c => c.fusion === "crossfire_script");
  assert.ok(g.choose(choice, g.choiceToken));
  assert.ok(g.finishFusion());
  assert.equal(g.manuscript, false);
  assert.deepEqual(g.build.fusions, ["crossfire_script"]);
});
