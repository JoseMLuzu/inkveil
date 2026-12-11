import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/model";
import { practicePicker } from "../src/practice";
import { weaponSlots } from "../src/progression";

test("Practice starts with a prepared weapon and can return to a normal start", () => {
  const g = new Game();
  g.practice = "evolution:spark";
  g.restart("spark");
  assert.deepEqual(g.build.weapons, { katana: 1 });
  assert.doesNotMatch(practicePicker(g.practice), /evolution:|Cadena de fuego|Pequeño sol|Sendero de cenizas/);

  g.practice = "max:pistols";
  g.restart();
  assert.deepEqual(g.build.weapons, { pistols: 5 });
  assert.deepEqual(g.build.evolved, []);

  g.practice = "fusion:crossfire_script";
  g.restart();
  assert.deepEqual(g.build.fusions, ["crossfire_script"]);
  assert.equal(weaponSlots(g.build), 1);
  assert.equal(g.manuscript, false);
  g.restart();
  assert.deepEqual(g.build.fusions, ["crossfire_script"]);

  g.practice = "";
  g.restart();
  assert.deepEqual(g.build, { weapons: { katana: 1 }, passives: {}, evolved: [] });
});

test("The Pilgrim returns to the katana after an explicit alternate loadout", () => {
  const g = new Game();
  g.restart("pistols");
  assert.deepEqual(g.build.weapons, { pistols: 1 });
  g.restart();
  assert.deepEqual(g.build.weapons, { katana: 1 });
});
