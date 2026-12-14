import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/model";
import { C, dist } from "../src/config";
import { FixedClock } from "../src/loop";
import { spawnEnemy, updateEnemies } from "../src/enemies";
import { updateWeapons, updateShots } from "../src/combat";
import { updatePlayer, makePlayer } from "../src/player";
const axis = { x: 0, z: 0 };
const fresh = () => {
  const g = new Game(() => 0.4);
  g.restart();
  g.spawn = 9999;
  return g;
};
function enemy(g: Game, kind = 0, x = 2, z = 0) {
  spawnEnemy(g, kind);
  const e = g.enemies.at(-1)!;
  e.x = x;
  e.z = z;
  e.hp = 1000;
  e.maxHp = 1000;
  return e;
}
test("Diagonal movement is normalized and matches at 30, 60, and 144 FPS", () => {
  const distances = [];
  for (const fps of [30, 60, 144]) {
    const p = makePlayer(),
      c = new FixedClock();
    for (let f = 0; f < fps; f++)
      c.advance(1 / fps, () => updatePlayer(p, C.step, { x: 1, z: 1 }));
    distances.push(Math.hypot(p.x, p.z));
  }
  for (const d of distances) assert.ok(Math.abs(d - C.speed) < 1e-8);
  const c = new FixedClock();
  assert.equal(
    c.advance(100, () => {}),
    6,
  );
});
test("Health and coins are independent, and contact damage grants temporary invulnerability", () => {
  const g = fresh();
  enemy(g, 3, 0, 0).timer = 99;
  g.step(C.step, axis);
  const hp = g.player.hp;
  assert.equal(hp, 90);
  for (let i = 0; i < 20; i++) g.step(C.step, axis);
  assert.equal(g.player.hp, hp);
  assert.equal(g.coins, 0);
  g.player.hp = 1;
  g.player.invincible = 0;
  g.step(C.step, axis);
  assert.equal(g.state, "lost");
});
test("Chispa hits and bounces, and chain attacks respect target exclusions", () => {
  const g = fresh();
  g.build.weapons.spark = 5;
  g.build.passives.bounce = 2;
  g.build.evolved = ["spark"];
  const a = enemy(g, 0, 2, 0),
    b = enemy(g, 0, 4, 0);
  g.grid.rebuild(g.enemies);
  updateWeapons(g, C.step, false);
  for (let i = 0; i < 30; i++) updateShots(g, C.step);
  assert.ok(a.hp < 1000);
  assert.ok(b.hp < 1000);
  assert.ok(a.hp > 800);
});
test("Orbs hit on a per-enemy interval and evolve into a ring", () => {
  const g = fresh();
  g.build.weapons.orbit = 1;
  const e = enemy(g, 0, 2.5, 0);
  g.grid.rebuild(g.enemies);
  updateWeapons(g, C.step, false);
  const hp = e.hp;
  assert.ok(hp < 1000);
  updateWeapons(g, C.step, false);
  assert.equal(e.hp, hp);
  g.build.evolved = ["orbit"];
  e.contact = 0;
  e.x = 3;
  g.grid.rebuild(g.enemies);
  updateWeapons(g, C.step, false);
  assert.ok(e.hp < hp);
});
test("The cone hits in front and the evolved trail expires", () => {
  const g = fresh();
  g.build.weapons.cone = 5;
  g.build.evolved = ["cone"];
  const a = enemy(g, 0, 2, 0),
    b = enemy(g, 0, -3, 0);
  g.grid.rebuild(g.enemies);
  updateWeapons(g, C.step, true);
  assert.ok(a.hp < 1000);
  assert.equal(b.hp, 1000);
  assert.ok(g.effects.some((e) => e.kind === "trail"));
  const trail = g.effects.find((e) => e.kind === "trail")!;
  assert.equal(trail.life, 3);
});
test("Devorador consumes coins and leaves experience", () => {
  const g = fresh(),
    e = enemy(g, 3, 5, 0);
  g.pickups = [
    { x: 5, z: 0, kind: "coin", value: 13 },
    { x: 5, z: 0, kind: "xp", value: 5 },
  ];
  updateEnemies(g, C.step);
  assert.equal(g.pickups.length, 1);
  assert.equal(g.pickups[0].kind, "xp");
  assert.ok(e.hp <= e.maxHp);
});
test("The second phase interleaves ring and fan attacks with chapter techniques, and victory requires eight minutes and the boss kill", () => {
  const g = fresh(),
    boss = enemy(g, 4, 10, 0);
  g.bossSpawned = true;
  boss.hp = boss.maxHp / 2;
  boss.timer = 0;
  updateEnemies(g, C.step);
  assert.equal(g.shots.length, 16);
  boss.timer = 0;
  updateEnemies(g, C.step);
  assert.equal(g.bossAttacks.cast?.id, 0);
  while (g.bossAttacks.cast) updateEnemies(g, C.step);
  boss.timer = 0;
  updateEnemies(g, C.step);
  assert.equal(g.shots.length, 21);
  g.time = C.duration;
  g.step(C.step, axis);
  assert.equal(g.state, "playing");
  boss.hp = 0;
  g.step(C.step, axis);
  assert.equal(g.state, "won");
  g.restart();
  assert.equal(g.state, "playing");
  assert.equal(g.bossSpawned, false);
  assert.equal(g.bossDead, false);
});
test("Enemies spawn inside the arena and outside immediate view", () => {
  const g = fresh();
  g.player.x = 21;
  g.player.z = 21;
  for (let i = 0; i < 20; i++) {
    spawnEnemy(g, 0);
    const e = g.enemies.at(-1);
    if (e) {
      assert.ok(dist(e, g.player) >= 14);
      assert.ok(Math.abs(e.x) <= 22 && Math.abs(e.z) <= 22);
    }
  }
});
test("Pause and upgrade selection freeze damage, enemies, and cooldowns", () => {
  const g = fresh();
  enemy(g, 0, 0, 0);
  g.burstCooldown = 4;
  for (const state of ["paused", "cards", "lost", "won"] as const) {
    g.state = state;
    const before = JSON.stringify([
      g.player,
      g.enemies,
      g.time,
      g.burstCooldown,
    ]);
    g.step(C.step, { x: 1, z: 0 });
    assert.equal(
      JSON.stringify([g.player, g.enemies, g.time, g.burstCooldown]),
      before,
    );
  }
});
test("Pickups respect caps and preserve experience when the cap is reached", () => {
  const g = fresh();
  for (let i = 0; i < 1000; i++) g.drop(i % 20, 0, "xp", 5);
  assert.equal(g.pickups.length, C.pickupCap);
  assert.equal(
    g.pickups.reduce((n, o) => n + o.value, 0),
    5000,
  );
});
