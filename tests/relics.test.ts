import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/model";
import { C } from "../src/config";
import { Kind } from "../src/enemy-clips";
import { spawnEnemy } from "../src/enemies";
import { hurt } from "../src/combat";
import { canCollect, canCombine, collect, combine, recipes, relicCards } from "../src/relics";
import { newBuild } from "../src/progression";

function run(items: Record<number, number> = {}) {
  const g = new Game(() => 0.8);
  g.restart();
  g.spawn = 999;
  g.build.weapons = {};
  g.build.relics = items;
  for (const id of Object.keys(items)) g.relic.equip(g, Number(id));
  return g;
}
function enemy(g: Game, dx = 1, kind: number = Kind.borron) {
  spawnEnemy(g, kind);
  const e = g.enemies.at(-1)!;
  return Object.assign(e, { x: g.player.x + dx, z: g.player.z, hp: 1000, maxHp: 1000, speed: 0, timer: 999 });
}
function step(g: Game, n = 1) {
  for (let i = 0; i < n; i++) g.step(C.step, { x: 0, z: 0 });
}
test("Every recipe consumes two rank I components, blocks repeats and preserves weapon slots", () => {
  assert.equal(recipes.length, 6);
  for (const r of recipes) {
    const b = newBuild();
    assert.equal(relicCards(b).length, 12);
    for (const id of r.receta!) {
      assert.ok(!canCombine(b, r.id));
      assert.ok(collect(b, id));
    }
    assert.ok(combine(b, r.id));
    assert.ok(!combine(b, r.id));
    assert.deepEqual(b.relics, { [r.id]: 1 });
    assert.deepEqual(b.weapons, { katana: 1 });
    for (const id of r.receta!) assert.ok(!canCollect(b, id));
  }
  const g = run({ 12: 1, 13: 1, 4: 3, 5: 2 });
  assert.ok(collect(g.build, 5));
  assert.ok(!collect(g.build, 6));
  assert.ok(!g.openFusion());
});
test("Deferred recipes remain available above rank I without reopening on upgrades", () => {
  const g = run({ 0: 3, 1: 1 });
  assert.ok(g.openFusion());
  assert.ok(g.closeFusion());
  g.gainXp(19);
  g.cards = relicCards(g.build).filter((c) => c.relic === 1);
  assert.ok(g.choose(0, g.choiceToken));
  assert.equal(g.state, "playing");
  assert.ok(g.openFusion());
  assert.ok(g.choose(0, g.choiceToken));
  assert.deepEqual(g.build.relics, { 12: 1 });
});
test("Fusing is optional, free and protected by the choice token", () => {
  const g = run({ 0: 1 });
  g.gainXp(19);
  g.cards = relicCards(g.build).filter((c) => c.relic === 1);
  assert.ok(g.choose(0, g.choiceToken));
  assert.equal(g.state, "fusion");
  const old = g.choiceToken;
  assert.ok(g.closeFusion());
  assert.ok(g.openFusion());
  assert.ok(!g.choose(0, old));
  g.manuscript = true;
  g.coins = 8;
  const token = g.choiceToken;
  assert.ok(g.choose(0, token));
  assert.ok(!g.choose(0, token));
  assert.deepEqual(g.build.relics, { 12: 1 });
  assert.ok(g.manuscript);
  assert.equal(g.coins, 8);
  g.restart();
  assert.equal(relicCards(g.build).length, 12);
});
test("Critical fallback, single-source bleeding and the Pact healing gate", () => {
  const g = run({ 12: 1 });
  const a = enemy(g),
    b = enemy(g);
  g.rng = () => 0.04;
  g.player.hp = 60;
  hurt(g, a, 10, "hit", true, 0);
  assert.equal(a.hp, 985);
  assert.equal(a.ink?.bleed?.stacks, 1);
  hurt(g, a, 999, "hit", true, 0);
  hurt(g, b, 999, "hit", true, 0);
  assert.equal(a.ink?.bleed?.stacks, 1);
  step(g);
  assert.equal(g.player.hp, 63);
  assert.equal(g.kills, 2);
});
test("Linked damage never chains back or propagates from ticks or copies", () => {
  const g = run({ 9: 3 });
  const a = enemy(g),
    b = enemy(g, 1.1),
    c = enemy(g, 1.2),
    d = enemy(g, 1.5);
  hurt(g, a, 100, "hit", true, 0);
  hurt(g, a, 20);
  hurt(g, a, 20, "hit", true, -1);
  assert.deepEqual([a.hp, b.hp, c.hp, d.hp], [860, 975, 975, 1000]);
});
test("A delayed disc gets independent hit sets and no extra primary launch", () => {
  const g = run({ 13: 1 });
  g.build.weapons = { disc: 1 };
  enemy(g, 2);
  step(g);
  const original = g.rangedInk.discs[0];
  assert.ok(original);
  g.state = "paused";
  step(g, 120);
  assert.equal(g.rangedInk.discs.length, 1);
  g.state = "playing";
  step(g, 18);
  const copies = g.rangedInk.discs;
  assert.equal(copies.length, 2);
  assert.notEqual(copies[0].outboundHits, copies[1].outboundHits);
  assert.equal(copies[1].damage, original.damage * 0.4);
  step(g, 20);
  assert.ok(g.rangedInk.discs.length <= 2);
  g.leaveRun();
  assert.equal(g.relic.cues.length, 0);
});
test("Mirror and scroll can each repeat one burst, never one roll per bullet", () => {
  const g = run({ 2: 3, 3: 3 });
  g.time = 5;
  g.rng = () => 0;
  g.build.weapons = { pistols: 4 };
  enemy(g, 8);
  step(g);
  // Release the scheduled burst before projectile travel can recycle any shots.
  const end = g.inkCasts.pistols!.events.at(-1)!;
  g.time += end + 0.25;
  g.relic.release(g);
  assert.deepEqual(
    g.relic.plan(g).map((c) => c.id),
    [2],
  );
  assert.equal(g.shots.filter((s) => s.criticalChance === -1).length, 8);
});
test("A shield refills, breaks once, and thorns reflect only lost health", () => {
  const g = run({ 10: 3, 11: 3 });
  const a = enemy(g);
  step(g, 900);
  assert.equal(g.relic.shield, 20);
  g.takeDamage(8, false, a);
  assert.equal(a.hp, 1000);
  assert.equal(g.relic.shield, 12);
  step(g, 900);
  assert.equal(g.relic.shield, 20);
  g.takeDamage(25, false, a);
  assert.equal(a.hp, 992.5);
  assert.equal(g.player.hp, 95);
  const h = run({ 17: 1 });
  const b = enemy(h);
  step(h, 900);
  h.takeDamage(25, false, b);
  h.takeDamage(10, true, b);
  assert.equal(b.hp, 910);
});
test("Time stops ordinary enemies, spares immune targets and detonates only once", () => {
  const g = run({ 14: 1 });
  const a = enemy(g),
    boss = enemy(g, 1.6, Kind.boss),
    immune = enemy(g);
  immune.slowImmune = true;
  assert.equal(g.relic.speed(g, a), 0.72);
  g.time = 10;
  g.relic.tick(g);
  assert.equal(g.relic.speed(g, a), 0);
  assert.equal(g.relic.speed(g, boss), 0.8);
  assert.equal(g.relic.speed(g, immune), 1);
  g.time = 11.5;
  g.relic.tick(g);
  g.relic.tick(g);
  assert.equal(a.hp, 940);
  assert.equal(g.relic.speed(g, a), 0.72);
});
test("Execution ignores bosses and pays at most ten extra seals per rolling minute", () => {
  const g = run({ 15: 1 });
  const boss = enemy(g, 1, Kind.boss);
  hurt(g, boss, 890);
  assert.equal(boss.hp, 110);
  for (let i = 0; i < 12; i++) {
    const a = enemy(g);
    hurt(g, a, 890);
    assert.equal(a.hp, 0);
  }
  assert.equal(g.coins, 10);
  g.relic.collectCoin(g, 1);
  g.relic.collectCoin(g, 1);
  assert.equal(g.coins, 13);
  g.time = 60;
  hurt(g, enemy(g), 890);
  assert.equal(g.coins, 14);
});
test("Decoy links expire in simulation time and reset between runs", () => {
  const g = run({ 16: 1 });
  const a = enemy(g),
    b = enemy(g, 1.2);
  assert.ok(g.dash({ x: 1, z: 0 }));
  assert.equal(g.relic.decoy?.links.length, 2);
  hurt(g, a, 100, "hit", true, 0);
  assert.equal(b.hp, 975);
  step(g, 132);
  assert.equal(g.relic.decoy, undefined);
  hurt(g, a, 100, "hit", true, 0);
  assert.equal(b.hp, 975);
  g.restart();
  assert.equal(g.relic.cues.length, 0);
});

test("Real level-up offers lead to each rank I fusion before resolving queued levels", () => {
  for (let i = 0; i < 12; i++) {
    const g = new Game(() => (i + 0.5) / 12);
    g.restart();
    g.gainXp(100);
    assert.equal(g.cards[0].relic, i);
    assert.ok(g.choose(0, g.choiceToken));
    const partner = g.cards.findIndex(c => c.completes);
    assert.ok(partner >= 0);
    const name = g.cards[partner].completes;
    assert.ok(g.choose(partner, g.choiceToken));
    assert.equal(g.state, "fusion");
    assert.equal(g.cards[0].name, name);
    assert.ok(g.choose(0, g.choiceToken));
    assert.equal(g.state, "cards");
    assert.equal(g.pending, 1);
    assert.equal(new Set(g.cards.map(c => c.id)).size, 3);
  }
});

test("The final slot cannot strand three unmatched relics and deferring resumes queued levels", () => {
  const g = run({ 0: 1, 2: 1, 4: 1 });
  g.gainXp(50);
  assert.ok(g.cards[0].completes);
  for (const c of g.cards) {
    if (c.relic !== undefined && !g.build.relics?.[c.relic]) assert.ok(c.completes);
  }
  assert.ok(g.choose(0, g.choiceToken));
  assert.ok(g.closeFusion());
  assert.equal(g.state, "cards");
  assert.ok(g.choose(0, g.choiceToken));
  assert.equal(g.state, "playing");
  assert.ok(g.openFusion());
});
