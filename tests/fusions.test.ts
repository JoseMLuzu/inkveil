import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { C } from "../src/config";
import { Kind } from "../src/enemy-clips";
import { spawnEnemy } from "../src/enemies";
import { fusionIds, fusionLevel, fusionRecipes } from "../src/fusion-config";
import { Game } from "../src/model";
import { applyUpgrade, availableCards, fusionCards, newBuild, weaponSlots } from "../src/progression";

const still = { x: 0, z: 0 };
function setup() {
  const g = new Game(() => 0.4);
  g.restart();
  g.spawn = g.attack = 9999;
  return g;
}

test("el Manuscrito se conserva al posponer y la pareja al 5 libera un espacio", () => {
  const g = setup();
  g.build.weapons = { katana: 5, pistols: 4, spark: 2 };
  assert.equal(g.openFusion(), false);
  g.manuscript = true;
  assert.equal(g.openFusion(), false);
  g.build.weapons.pistols = 5;
  assert.ok(g.openFusion());
  const token = g.choiceToken;
  g.step(C.step, still);
  assert.equal(g.time, 0);
  assert.ok(g.closeFusion());
  assert.equal(g.manuscript, true);
  assert.ok(g.openFusion());
  assert.equal(g.choose(0, token), false);
  assert.ok(g.choose(0, g.choiceToken));
  assert.equal(g.manuscript, false);
  assert.equal(g.state, "fusion-reveal");
  assert.equal(g.fusionReveal, "crossfire_script");
  g.step(C.step, still);
  assert.equal(g.time, 0);
  assert.equal(g.fusionCombat.casts.size, 0);
  assert.equal(g.choose(0, g.choiceToken), false);
  assert.ok(g.finishFusion());
  assert.equal(g.finishFusion(), false);
  assert.deepEqual(g.build.weapons, { spark: 2 });
  assert.deepEqual(g.build.fusions, ["crossfire_script"]);
  assert.equal(weaponSlots(g.build), 2);
  assert.ok(applyUpgrade(g.build, "bow"));
  assert.equal(weaponSlots(g.build), 3);
  assert.equal(applyUpgrade(g.build, "disc"), false);
  assert.equal(availableCards(g.build, 100, 100, 100).some((c) => c.id === "disc"), false);
  g.restart();
  assert.equal(g.manuscript, false);
  assert.deepEqual(g.build, newBuild());
  assert.equal(g.fusionCombat.casts.size, 0);
});

test("el Recorte entrega el Manuscrito aun con el suelo lleno, sin perder experiencia", () => {
  const g = setup();
  g.build.weapons = { seal: 5, brush: 5 };
  for (let i = 0; i < C.pickupCap; i++) g.drop(12, 12, "xp", 1);
  spawnEnemy(g, Kind.recorte);
  const elite = g.enemies[0];
  Object.assign(elite, { x: 1.03, z: 0, hp: 0 });
  g.step(C.step, still);
  assert.equal(g.manuscript, true);
  assert.equal(g.state, "fusion");
  assert.equal(g.cards[0].fusion, "forbidden_canvas");
  assert.equal(g.pickups.filter((p) => p.kind === "xp").reduce((total, p) => total + p.value, 0), C.pickupCap + 22);
});

test("las ocho recetas tienen su atlas RGBA y despachan ataques en simulación", () => {
  for (const id of fusionIds) {
    const atlas = readFileSync(`public/assets/weapons/fusiones/${id}.png`);
    assert.equal(atlas.readUInt32BE(16), 1536);
    assert.equal(atlas.readUInt32BE(20), 1024);
    assert.equal(atlas[25], 6);
    const g = setup();
    const recipe = fusionRecipes[id];
    g.build.weapons = Object.fromEntries(recipe.pair.map((base) => [base, fusionLevel]));
    assert.deepEqual(fusionCards(g.build).map((card) => card.fusion), [id]);
    g.manuscript = true;
    assert.ok(g.openFusion());
    assert.ok(g.choose(0, g.choiceToken));
    for (const x of [2.4, 4, 6]) {
      spawnEnemy(g, Kind.borron);
      Object.assign(g.enemies.at(-1)!, { x, z: 0, hp: 5000, maxHp: 5000, speed: 0, timer: 9999 });
    }
    g.step(C.step, still);
    assert.equal(g.time, 0);
    assert.ok(g.finishFusion());
    while (g.time < 0.2) g.step(C.step, still);
    assert.ok(g.enemies.every((e) => e.hp === 5000), id);
    while (g.time < 0.97) g.step(C.step, still);
    assert.ok(g.enemies.some((e) => e.hp < 5000), id);
    if (id === "living_mural" || id === "forbidden_canvas") assert.ok(g.paint.length > 0, id);
    if (id === "living_mural" || id === "plaguewheel") assert.ok(g.enemies.some((e) => e.ink?.infection), id);
    if (id === "final_decree") assert.ok(g.enemies.some((e) => e.ink?.condemnedUntil), id);
    if (id === "crossfire_script" || id === "severed_verse") assert.ok(g.enemies.some((e) => e.ink?.bleed), id);
  }
});

test("si el Recorte también da un nivel, la fusión se propone tras la carta de experiencia", () => {
  const g = setup();
  g.build.weapons = { seal: 5, brush: 5 };
  spawnEnemy(g, Kind.recorte);
  Object.assign(g.enemies[0], { x: 0.4, z: 0, hp: 0 });
  g.step(C.step, still);
  assert.ok(g.manuscript);
  assert.equal(g.state, "cards");
  assert.ok(g.choose(0, g.choiceToken));
  assert.equal(g.state, "fusion");
  assert.equal(g.cards[0].fusion, "forbidden_canvas");
});


test("el estreno lanza una sola vez aun con la arena vacía", () => {
  const g = setup();
  g.build.weapons = { pistols: 5, bow: 5 };
  g.manuscript = true;
  assert.ok(g.openFusion());
  assert.ok(g.choose(0, g.choiceToken));
  assert.ok(g.finishFusion());
  g.step(C.step, still);
  const cast = g.fusionCombat.casts.get("split_sentence");
  assert.ok(cast);
  assert.ok(Number.isFinite(cast.x) && Number.isFinite(cast.z));
  while (g.time < 0.35) g.step(C.step, still);
  assert.equal(cast.nextPulse, 1);
  while (g.time < 3.5) g.step(C.step, still);
  assert.equal(g.fusionCombat.casts.size, 0);
  assert.equal(g.kills, 0);
});
