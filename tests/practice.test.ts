import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/model";
import { P } from "../src/config";
import { weaponSlots } from "../src/progression";

test("la partida de prueba carga un arma lista y puede volver al inicio normal", () => {
  const g = new Game();
  g.practice = "evolution:spark";
  g.restart("katana");
  assert.equal(g.build.weapons.spark, 5);
  assert.equal(g.build.passives.bounce, P.evolutionLevel);
  assert.deepEqual(g.build.evolved, ["spark"]);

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
