import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { bosses, bossFrame, bossAnchor } from "../src/boss-motion";
import { AI, C } from "../src/config";
import { spawnEnemy, updateEnemies } from "../src/enemies";
import { Kind } from "../src/enemy-clips";
import { Game } from "../src/model";

for (const id of ["archivo_olvidado", "jardin_de_tinta"] as const) {
  const { clip } = bosses[id];
  test(`${id} uses a six-frame RGBA atlas at the supplied cadence`, () => {
    const png = readFileSync(new URL("../public/assets/enemies/bosses/" + clip.atlas, import.meta.url));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [1536, 1024, 6]);
    for (let i = 0; i < 6; i++) {
      assert.equal(bossFrame(id, i * clip.frameDurationMs / 1000), i);
      assert.ok(bossAnchor(id, i) > .9 && bossAnchor(id, i) <= 1);
    }
    assert.equal(bossFrame(id, clip.durationMs / 1000), 0);
  });

  test(`${id} keeps moving at close range, pauses, and plants its feet to shoot`, () => {
    const g = new Game(() => .4);
    g.restart(undefined, "peregrino", id);
    spawnEnemy(g, Kind.boss);
    const e = g.enemies[0];
    e.x = g.player.x + 10;
    e.z = g.player.z;
    updateEnemies(g, C.step);
    const elapsed = e.walk;
    assert.ok(elapsed > 0);
    g.state = "paused";
    g.step(C.step, { x: 0, z: 0 });
    assert.equal(e.walk, elapsed);
    g.state = "playing";
    e.x = g.player.x + 4;
    const z = e.z;
    updateEnemies(g, C.step);
    assert.ok(e.walk > elapsed);
    assert.notEqual(e.z, z);
    e.x = g.player.x + 10;
    e.hp = e.maxHp / 2;
    for (const count of [AI.bossRingCount, 5]) {
      if (count === 5) {
        e.timer = 0;
        updateEnemies(g, C.step);
        assert.ok(g.bossAttacks.cast);
        while (g.bossAttacks.cast) updateEnemies(g, C.step);
      }
      e.timer = 2;
      updateEnemies(g, C.step);
      assert.ok(e.walk > 0);
      const planted = e.walk;
      e.timer = .2;
      updateEnemies(g, C.step);
      assert.equal(e.walk, planted);
      const before = g.shots.length;
      e.timer = 0;
      updateEnemies(g, C.step);
      assert.equal(g.shots.length - before, count);
      assert.equal(e.walk, planted);
    }
  });

  test(`${id} draws a non-combatant preview, then spawns once at the same spot`, () => {
    const g = new Game(() => .4);
    g.restart(undefined, "peregrino", id);
    g.spawn = 999;
    const step = () => g.step(C.step, { x: 0, z: 0 });
    g.time = C.bossAt - AI.bossDrawing;
    step();
    const site = g.bossSketch;
    assert.ok(site);
    assert.equal(g.enemies.length, 0);
    const time = g.time;
    g.state = "paused";
    step();
    assert.equal(g.time, time);
    assert.equal(g.bossSketch, site);
    g.state = "playing";
    Object.assign(g.player, site);
    for (let i = 0; i < Math.ceil(AI.bossDrawing / C.step); i++) step();
    assert.equal(g.bossSketch, undefined);
    assert.equal(g.enemies.length, 1);
    const boss = g.enemies[0];
    assert.equal(boss.kind, Kind.boss);
    assert.ok(Math.hypot(boss.x - site.x, boss.z - site.z) < .2);
    assert.equal(g.player.hp, g.player.maxHp);
    g.restart();
    assert.equal(g.bossSketch, undefined);
    assert.equal(g.enemies.length, 0);
  });
}

test("the quill absorbs only visible enemies without rewards and keeps independent poses", () => {
  const g = new Game(() => .4);
  g.restart();
  spawnEnemy(g, Kind.borron);
  spawnEnemy(g, Kind.tachon);
  const [near, far] = g.enemies;
  const { x, z } = g.player;
  Object.assign(near, { x: x + 4, z });
  Object.assign(far, { x: x + 18, z });
  const view = { x, z, halfWidth: 10, halfDepth: 8 };
  const step = () => g.step(C.step, { x: 0, z: 0 }, view);
  g.time = C.bossAt - AI.bossDrawing - AI.bossAbsorption;
  g.spawn = 0;
  step();
  const sources = g.bossSketch?.sources;
  assert.ok(sources);
  assert.deepEqual(sources.map(s => s.id), [near.id]);
  assert.deepEqual(g.enemies.map(e => e.id), [far.id]);
  assert.equal(g.kills, 0);
  assert.equal(g.pickups.length, 0);
  assert.equal(g.xp, 0);
  const time = g.time;
  g.state = "paused";
  step();
  assert.equal(g.time, time);
  assert.equal(g.bossSketch?.sources, sources);
  g.state = "playing";
  spawnEnemy(g, Kind.borron);
  assert.equal(g.enemies.at(-1), near);
  assert.notEqual(sources[0].id, near.id);
  assert.equal(sources[0].x, x + 4);
  g.restart();
  assert.equal(g.bossSketch, undefined);
});

test("a full horde cannot block the boss after absorption", () => {
  const g = new Game(() => .4);
  g.restart();
  g.spawn = 999;
  for (let i = 0; i < C.enemyCap; i++) spawnEnemy(g, Kind.borron);
  assert.equal(g.enemies.length, C.enemyCap);
  g.time = C.bossAt - AI.bossDrawing - AI.bossAbsorption;
  const step = () => g.step(C.step, { x: 0, z: 0 });
  step();
  assert.equal(g.bossSketch?.sources?.length, C.enemyCap);
  assert.equal(g.enemies.length, 0);
  while (g.time < C.bossAt) step();
  assert.deepEqual(g.enemies.map(e => e.kind), [Kind.boss]);
  assert.equal(g.bossSketch, undefined);
  assert.equal(g.kills, 0);
});
