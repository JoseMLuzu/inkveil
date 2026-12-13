import assert from "node:assert/strict";
import { test } from "node:test";
import { gardenBasin, scenarios } from "../src/archive-layout";
import { playerRadius } from "../src/character-config";
import { C } from "../src/config";
import { Game } from "../src/model";
import { dashTravel } from "../src/enemy-clips";

const north = { x: 0, z: -1 };
function clearance(g: Game) {
  return Math.hypot(g.player.x - gardenBasin.x, g.player.z - gardenBasin.z)
    - gardenBasin.radius - playerRadius;
}

test("Garden spawn, movement and restart use the selected chapter for every character", () => {
  const g = new Game(() => .4);
  for (const id of ["peregrino", "el_borrado", "la_cronista"] as const) {
    g.restart(undefined, id, "jardin_de_tinta");
    assert.deepEqual(g.previousPlayer, scenarios.jardin_de_tinta.spawn);
    assert.ok(clearance(g) > 1);
    g.spawn = 999;
    g.player.x = gardenBasin.x;
    for (let i = 0; i < 90; i++) g.step(C.step, north);
    assert.ok(Math.abs(clearance(g)) < 1e-6);
    g.restart();
    assert.equal(g.scenarioId, "jardin_de_tinta");
    assert.equal(g.player.z, scenarios.jardin_de_tinta.spawn.z);
    assert.equal(g.player.characterId, id);
  }
  g.restart(undefined, "peregrino", "archivo_olvidado");
  assert.deepEqual(g.previousPlayer, { x: 0, z: 0 });
  assert.equal(g.scenario.obstacles.length, 3);
});

test("The lotus basin clips player dashes, Tachadura and enemy charges", () => {
  const g = new Game(() => .4);
  for (const ultimate of [false, true]) {
    g.restart(undefined, "el_borrado", "jardin_de_tinta");
    g.spawn = 999;
    g.player.x = gardenBasin.x;
    g.player.z = gardenBasin.z + gardenBasin.radius + 1.5;
    const attack = { x: g.player.x, z: g.player.z, dx: 0, dz: -1 };
    assert.ok(dashTravel(attack, g.scenario.obstacles) <= 1.5);
    g.ultimateCharge = 100;
    assert.ok(ultimate ? g.burst(north) : g.dash(north));
    let closest = Infinity;
    for (let i = 0; i < 120; i++) {
      g.step(C.step, { x: 0, z: 0 });
      closest = Math.min(closest, clearance(g));
    }
    assert.ok(Math.abs(closest) < .01);
  }
});
