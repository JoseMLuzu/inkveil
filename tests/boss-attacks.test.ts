import { bossGesture } from "../src/boss-gesture";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import fx from "../src/assets/boss-fx.json";
import { bossRules, techniques } from "../src/boss-config";
import { C, dist } from "../src/config";
import { spawnEnemy, updateEnemies } from "../src/enemies";
import { Kind } from "../src/enemy-clips";
import { Game } from "../src/model";
import { updateShots } from "../src/combat";

const still = { x: 0, z: 0 };
function setup(id: number) {
  const g = new Game(() => 0.4);
  g.restart(undefined, "peregrino", id < 3 ? "archivo_olvidado" : "jardin_de_tinta");
  g.spawn = Infinity;
  g.bossSpawned = true;
  spawnEnemy(g, Kind.boss);
  const boss = g.enemies[0];
  Object.assign(boss, { x: 0, z: 10, timer: 0, speed: 0 });
  Object.assign(g.player, { x: 6, z: 10, invincible: 500 });
  const tick = (dt = C.step) => {
    g.time += dt;
    updateEnemies(g, dt);
  };
  for (let i = 0; i < 1300 && g.bossAttacks.cast?.id !== id; i++) tick();
  const cast = g.bossAttacks.cast!;
  assert.equal(cast.id, id);
  g.player.invincible = 0;
  const until = (t: number) => {
    if (cast.age < t) tick(t - cast.age);
  };
  return { g, boss, cast, tick, until };
}

test("Boss pose and individual effect sheets fit the supplied atlas layout", () => {
  function check(file: string, width: number, height: number) {
    const bytes = readFileSync(
      new URL("../public/assets/enemies/bosses/attacks/" + file, import.meta.url),
    );
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20), bytes[25]], [width, height, 6]);
  }
  for (const name of ["archivo.png", "jardin.png"]) check(name, 1448, 1086);
  for (const clip of fx.filter((f) => f.width === 128))
    check(
      "ink-v2/" + clip.file.split("/")[1],
      clip.columns * clip.width,
      Math.ceil(clip.count / clip.columns) * clip.height,
    );
});

test("Stitch locks aim, waits one second and hits just once across large steps", () => {
  const { g, cast, until } = setup(0);
  until(0.99);
  assert.equal(g.player.hp, 100);
  until(1.08);
  assert.equal(g.player.hp, 80);
  assert.equal(g.player.invincible, 0.6);
  g.player.invincible = 0;
  until(2);
  assert.equal(g.player.hp, 80);
  const dodge = setup(0);
  dodge.g.player.z += 2;
  dodge.until(1.1);
  assert.equal(dodge.g.player.hp, 100);
  assert.equal(dodge.cast.angle, cast.angle);
});

test("Closing pages cover both sides and preserve the announced corridor", () => {
  for (const side of [-1, 0, 1]) {
    const { g, cast, until } = setup(1);
    g.player.x = cast.safeX + side * 4;
    until(1.49);
    assert.equal(g.player.hp, 100);
    until(1.51);
    assert.equal(g.player.hp, side ? 72 : 100);
  }
});

test("Loose pages land together, use their own contact damage and respect the cap", () => {
  const { g, until, tick } = setup(2);
  until(1.44);
  assert.equal(g.enemies.length, 1);
  until(1.45);
  assert.equal(g.enemies.length, 5);
  const page = g.enemies[1];
  assert.ok(page.page);
  assert.equal(page.hp, 120);
  Object.assign(g.player, { x: page.x, z: page.z });
  page.timer = 0;
  tick();
  tick(0.8);
  assert.equal(g.player.hp, 94);
  g.player.invincible = Infinity;
  for (let i = 0; i < 2400; i++) tick();
  assert.equal(g.enemies.filter((e) => e.page).length, 8);
});

test("Waltz emits three staggered waves with a three-second petal lifetime", () => {
  const { g, until } = setup(3);
  until(0.79);
  assert.equal(g.shots.length, 0);
  for (const [index, at] of [0.8, 1.35, 1.9].entries()) {
    until(at);
    assert.equal(g.shots.length, 8 * (index + 1));
  }
  assert.equal(g.shots.filter((s) => s.style === "ivory").length, 12);
  assert.ok(g.shots.every((s) => s.life === 3 && s.damage === 10 && s.hostile));
  updateShots(g, 3);
  assert.equal(g.shots.length, 0);
});

test("Flower steps reach the three marked positions and detonate only after blooming", () => {
  const { g, boss, cast, until } = setup(4);
  for (const [i, at] of [1.04, 1.74, 2.44].entries()) {
    until(at + 0.001);
    assert.ok(dist(boss, cast.points[i]) < 0.001);
    if (i === 1) {
      Object.assign(g.player, cast.points[0]);
      until(2.23);
      assert.equal(g.player.hp, 100);
      until(2.25);
      assert.equal(g.player.hp, 82);
    }
  }
  g.player.invincible = 0;
  Object.assign(g.player, cast.points[2]);
  until(3.65);
  assert.equal(g.player.hp, 64);
});

test("Thorns expire before their fade and share a one-second hit interval", () => {
  const { g, cast, until } = setup(5);
  g.player.x = cast.origin.x + cast.arcs[0].radius;
  g.player.z = cast.origin.z;
  until(1.29);
  assert.equal(g.player.hp, 100);
  until(1.31);
  assert.equal(g.player.hp, 86);
  g.player.invincible = 0;
  until(2.3);
  assert.equal(g.player.hp, 86);
  until(2.32);
  assert.equal(g.player.hp, 72);
  g.player.invincible = 0;
  until(bossRules.thornEnd + 0.01);
  assert.equal(g.player.hp, 72);
});

test("Casts freeze on pause, cancel on death, and reset between runs", () => {
  for (const id of techniques.keys()) {
    const { g, boss, cast } = setup(id);
    const age = cast.age;
    g.state = "paused";
    g.step(1, still);
    assert.equal(cast.age, age);
    g.state = "playing";
    boss.hp = 0;
    g.step(C.step, still);
    assert.equal(g.bossAttacks.cast, undefined);
    assert.equal(g.shots.length, 0);
    g.restart();
    assert.equal(g.enemies.length, 0);
    assert.equal(g.bossAttacks.cast, undefined);
  }
});

test("The binder anticipates, slams and settles on both sides of the arena", () => {
  for (const direction of [-1, 1]) {
    const windup = bossGesture(0, .87, direction);
    const stitch = bossGesture(0, techniques[0].hit, direction);
    assert.ok(windup.lean * direction > 0);
    assert.ok(stitch.lean * direction < 0);
    assert.ok(bossGesture(1, 1.35, direction).lift > 0);
    assert.ok(bossGesture(1, 1.5, direction).stretch < -.1);
    for (const [id, end] of bossRules.resumeWalk.entries()) {
      const pose = bossGesture(id, end, direction);
      assert.ok(!pose.lift && !pose.lean && !pose.stretch);
    }
  }
});

test("Heavy attack cues fire once even when one step crosses both events", () => {
  for (const id of [0, 1, 2]) {
    const { g, until } = setup(id);
    g.feedback.clear();
    until(techniques[id].hit + .05);
    until(techniques[id].hit + .1);
    if (id === 2) until(bossRules.land + .1);
    assert.deepEqual(g.feedback.specials.map(c => c.kind), id === 2
      ? ["binding-pull", "ink-seam", "paper-land"]
      : ["binding-pull", "binding-slam"]);
    assert.equal(g.feedback.cues.filter(c => c.kind === "impact").length, 1);
  }
});
