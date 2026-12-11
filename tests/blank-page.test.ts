import { test } from "node:test";
import assert from "node:assert/strict";
import { C } from "../src/config";
import { Game } from "../src/model";
import { Kind } from "../src/enemy-clips";
import { spawnEnemy } from "../src/enemies";
import { blankPageTiming } from "../src/blank-page";
import type { Shot } from "../src/types";

const still = { x: 0, z: 0 };
function setup() {
  const g = new Game(() => 0.5);
  g.restart();
  g.build.weapons = {};
  g.spawn = 9999;
  return g;
}
function target(g: Game, x: number, kind: number = Kind.borron) {
  spawnEnemy(g, kind);
  const e = g.enemies.at(-1)!;
  Object.assign(e, { x, z: 0, hp: 1000, maxHp: 1000, speed: 0, timer: 99 });
  return e;
}
function shot(x: number, hostile = true): Shot {
  return { x, z: 0, vx: 0, vz: 0, life: 5, damage: 10, hostile, hits: [], bounces: 0 };
}
function advance(g: Game, until: number, axis = still) {
  while (g.time < until) g.step(C.step, axis);
}

test("Página en blanco keeps its origin and hits once as the wave arrives", () => {
  const g = setup();
  const near = target(g, 3);
  const far = target(g, 6.5);
  const outside = target(g, -9);
  const flame = g.player.flame;
  assert.ok(g.burst());
  assert.equal(g.player.flame, flame - C.burstCost);
  assert.equal(g.burst(), false);
  advance(g, 0.25, { x: -1, z: 0 });
  assert.equal(near.hp, 1000);
  assert.ok(g.player.x < -1);
  assert.equal(g.blankPage?.x, 0);
  advance(g, 0.49, { x: -1, z: 0 });
  assert.equal(near.hp, 1000 - C.burstDamage);
  assert.ok(near.x > 3);
  assert.equal(far.hp, 1000);
  advance(g, blankPageTiming.end + 0.1);
  assert.equal(near.hp, 1000 - C.burstDamage);
  assert.equal(far.hp, 1000 - C.burstDamage);
  assert.equal(outside.hp, 1000);
  assert.equal(g.blankPage, undefined);
});

test("The wave erases hostile shots from the normal pool and the boss resists pushback", () => {
  const g = setup();
  const boss = target(g, -4, Kind.boss);
  g.bossSpawned = true;
  const close = shot(2);
  const edge = shot(6.97);
  const outside = shot(8);
  const friendly = shot(2, false);
  g.shots.push(close, edge, outside, friendly);
  g.burst();
  advance(g, 0.26);
  assert.ok(g.shots.includes(close));
  advance(g, 0.45);
  assert.ok(g.shotPool.includes(close));
  assert.ok(g.shots.includes(edge));
  advance(g, 0.8);
  assert.equal(boss.hp, 1000 - C.burstDamage);
  assert.equal(boss.x, -4);
  assert.deepEqual(g.shots, [outside, friendly]);
});

test("Pause, restart, and defeat stop Página en blanco", () => {
  const g = setup();
  const e = target(g, 2);
  g.burst();
  g.state = "paused";
  g.step(0.6, still);
  assert.equal(g.time, 0);
  assert.equal(e.hp, 1000);
  assert.ok(g.blankPage);
  g.restart();
  assert.equal(g.blankPage, undefined);
  assert.equal(g.burstCooldown, 0);
  g.burst();
  g.player.hp = 0;
  g.step(C.step, still);
  assert.equal(g.state, "lost");
  assert.equal(g.blankPage, undefined);
});
