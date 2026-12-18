import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { AtlasAnimation } from "../src/atlas-motion";
import manifest from "../src/assets/el-cartografo.json";
import { horizon } from "../src/cartography";
import { routeTuning } from "../src/character-config";
import { C } from "../src/config";
import { spawnEnemy } from "../src/enemies";
import { Game } from "../src/model";

const still = { x: 0, z: 0 };
function run() {
  const g = new Game(() => .4);
  g.restart(undefined, "el_cartografo");
  g.spawn = 999;
  return g;
}
function enemy(g: Game, x: number, hp = 1000) {
  spawnEnemy(g, 0);
  return Object.assign(g.enemies.at(-1)!, { x, z: 0, hp, maxHp: hp, speed: 0, timer: 999 });
}

test("Cartographer sheets fit the supplied grid and turns retain the walking phase", () => {
  for (const direction of Object.values(manifest.directions)) {
    const file = direction.file.replace("/atlas.png", ".png");
    const png = readFileSync(new URL("../public/assets/player/el-cartografo/" + file, import.meta.url));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [1536, 1024, 6]);
  }
  const animation = new AtlasAnimation("el_cartografo");
  animation.advance(.26, .26 * 6.3, 0);
  assert.equal(animation.frame().sourceRect.x, 1024);
  animation.advance(.13, -.13 * 6.3, 0);
  assert.ok(animation.flip);
  assert.equal(animation.frame().sourceRect.y, 512);
  assert.equal(animation.frame().anchor.x, 335 / 512);
  animation.advance(.13, 0, -1);
  assert.equal(animation.scale, .9875);
  animation.advance(.26, 0, 1);
  assert.equal(animation.frame().sourceRect.x, 0);
});

test("Horizon scales direct arrow contacts independently up to 35 percent", () => {
  const g = run();
  assert.equal(g.player.hp, 80);
  assert.equal(g.build.weapons.bow, 1);
  assert.equal(g.ultimateCharge, 30);
  const near = enemy(g, 4), far = enemy(g, 12);
  // The shared bow fires from an offset socket, so align the second target with that ray.
  far.z = -8 * Math.tan(Math.asin(.47 / 4));
  for (let i = 0; i < 70; i++) g.step(C.step, still);
  assert.ok(far.hp < near.hp && near.hp < 1000);
  assert.equal(horizon(0), 1);
  assert.equal(horizon(25), 1.35);
  g.restart(undefined, "peregrino");
  assert.equal(g.player.hp, 100);
  assert.equal(g.build.weapons.katana, 1);
});

test("Return route locks the healthiest target and hits once per mark through intervening enemies", () => {
  const g = run();
  g.rangedInk.bowReady = 999;
  g.ultimateCharge = 100;
  assert.equal(g.burst(), false);
  assert.equal(g.ultimateCharge, 100);
  for (let i = 0; i < 86; i++) g.step(C.step, { x: -1, z: 0 });
  assert.equal(g.route.marks.length, routeTuning.marks);
  const first = enemy(g, 2), last = enemy(g, 5, 1500);
  assert.ok(g.burst());
  assert.equal(g.route.cast?.target, last.id);
  assert.equal(g.ultimateCharge, 0);
  assert.equal(g.burst(), false);
  g.state = "paused";
  g.step(3, still);
  assert.equal(last.hp, 1500);
  g.state = "playing";
  for (let i = 0; i < 130; i++) g.step(C.step, still);
  const total = routeTuning.damage * routeTuning.marks;
  assert.equal(first.hp, 1000 - total);
  assert.equal(last.hp, 1500 - total);
  assert.equal(g.route.cast, undefined);
});

test("Death and restart discard the route and pending arrows", () => {
  const g = run();
  enemy(g, 5);
  g.ultimateCharge = 100;
  assert.ok(g.burst());
  g.takeDamage(1000);
  g.step(C.step, still);
  assert.equal(g.route.cast, undefined);
  g.restart();
  assert.equal(g.ultimateCharge, 30);
  assert.equal(g.route.marks.length, 0);
});
