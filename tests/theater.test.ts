import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { stageBounds, moveAroundStacks, stackRayDistance } from "../src/archive-layout";
import { descent, idle, stride, collapse } from "../src/boss-motion";
import { AI, C } from "../src/config";
import { Kind } from "../src/enemy-clips";
import { Game } from "../src/model";

import { advancePuppet, puppetCast, stageRules } from "../src/puppet-combat";
import { spawnEnemy, updateEnemies } from "../src/enemies";

test("puppet atlases match all four clips and share a planted foot", () => {
  for (const clip of [descent, idle, stride, collapse]) {
    const png = readFileSync("public/assets/enemies/bosses/Titiritero/" + clip.archivo);
    assert.equal(png.readUInt32BE(16), clip.columnas * clip.celda[0]);
    assert.equal(png.readUInt32BE(20), Math.ceil(clip.frames / clip.columnas) * clip.celda[1]);
    assert.deepEqual(clip.ancla, [128, 355]);
    assert.ok(Math.abs(clip.frames * clip.segundosPorFrame - clip.duracionSegundos) < 1e-6);
  }
});

test("the stage clips movement and swept attacks at both curtains", () => {
  const g = new Game();
  g.restart(undefined, "el_borrado", "teatro_marionetas");
  for (const sign of [-1, 1]) {
    const body = { x: 0, z: 0 };
    assert.equal(stackRayDistance(0, 0, 0, sign, 0.3, g.scenario.obstacles), stageBounds.halfDepth);
    moveAroundStacks(body, 100, sign * 100, 0.3, 22, false, g.scenario.obstacles);
    assert.deepEqual(body, { x: 22, z: sign * stageBounds.halfDepth });
  }
});

test("the puppeteer descends, cycles three acts, falls and resets", () => {
  const g = new Game(() => 0.4);
  g.restart(undefined, "peregrino", "teatro_marionetas");
  g.spawn = 999;
  g.player.invincible = 100;
  g.time = C.bossAt - descent.duracionSegundos - AI.bossAbsorption;
  const step = () => g.step(C.step, { x: 0, z: 0 });
  step();
  assert.ok(g.bossSketch);
  const time = g.time;
  g.state = "paused";
  step();
  assert.equal(g.time, time);
  g.state = "playing";
  const acts = new Set<number>();
  for (let i = 0; i < 21 / C.step; i++) {
    step();
    if (g.bossAttacks.puppet.cast) acts.add(g.bossAttacks.puppet.cast.index);
  }
  assert.deepEqual([...acts], [0, 1, 2]);
  const boss = g.enemies.find((e) => e.kind === Kind.boss)!;
  boss.hp = 0;
  step();
  assert.ok(g.fallenPuppet);
  assert.equal(g.bossDead, true);
  g.restart();
  assert.equal(g.fallenPuppet, undefined);
  assert.equal(g.scenarioId, "teatro_marionetas");
});

function encounter() {
  const g = new Game();
  g.restart(undefined, "peregrino", "teatro_marionetas");
  g.bossSpawned = true;
  spawnEnemy(g, Kind.boss);
  const e = g.enemies[0];
  Object.assign(e, { x: 0, z: 0, timer: 0 });
  Object.assign(g.player, { x: 4, z: 0 });
  return { g, e };
}

test("both sweeping hands strike once and leave harmless ink", () => {
  for (const index of [0, 4]) {
    const { g, e } = encounter();
    const c = puppetCast(index, e, g.player);
    advancePuppet(g, e, c, c.clip.impactosSegundos[0] - 0.01);
    assert.equal(g.player.hp, 100);
    advancePuppet(g, e, c, 0.18);
    assert.equal(g.player.hp, 100 - stageRules.damage[index]);
    g.player.invincible = 0;
    advancePuppet(g, e, c, 1);
    assert.equal(g.hitSerial, 1);
  }
});

test("opposite facades sweep only the two lanes, including skipped frames", () => {
  for (const direction of [-1, 0, 1]) {
    const { g, e } = encounter();
    const c = puppetCast(1, e, g.player);
    g.player.z = direction * stageRules.laneOffset;
    advancePuppet(g, e, c, 3);
    assert.equal(g.hitSerial, Math.abs(direction));
  }
});

test("masks check the marked positions at each separate impact", () => {
  const { g, e } = encounter();
  const c = puppetCast(2, e, g.player);
  for (const [i, t] of c.clip.impactosSegundos.entries()) {
    g.player.invincible = 0;
    Object.assign(g.player, c.masks[i]);
    advancePuppet(g, e, c, t - c.age);
    assert.equal(g.hitSerial, i + 1);
  }
});

test("stride stays on stage and the rolling mask hits only once on the way to the edge", () => {
  const { g, e } = encounter();
  e.z = 10;
  Object.assign(g.player, { x: 0, z: 12 });
  const stride = puppetCast(3, e, g.player);
  advancePuppet(g, e, stride, 1.5);
  assert.equal(e.z, stageBounds.halfDepth);
  assert.equal(g.hitSerial, 1);
  Object.assign(e, { x: 0, z: 0 });
  Object.assign(g.player, { x: 5, z: 0, invincible: 0 });
  const roll = puppetCast(5, e, g.player);
  advancePuppet(g, e, roll, 1.4);
  assert.equal(g.hitSerial, 2);
  Object.assign(g.player, { ...roll.end, invincible: 0 });
  advancePuppet(g, e, roll, 1);
  assert.equal(g.hitSerial, 2);
});

test("half health interrupts the old attack and starts the three stringless attacks after the fall", () => {
  const { g, e } = encounter();
  const state = g.bossAttacks.puppet;
  updateEnemies(g, C.step);
  assert.equal(state.cast?.index, 0);
  e.hp = e.maxHp / 2;
  updateEnemies(g, C.step);
  assert.ok(state.falling > 0);
  assert.ok(!state.cast);
  g.player.invincible = 100;
  const ids = new Set<number>();
  for (let i = 0; i < 14 / C.step; i++) {
    updateEnemies(g, C.step);
    const cast = g.bossAttacks.puppet.cast;
    if (cast) ids.add(cast.index);
  }
  assert.deepEqual([...ids], [3, 4, 5]);
  g.restart();
  assert.equal(g.bossAttacks.puppet.loose, false);
});
