import { test } from "node:test";
import assert from "node:assert/strict";
import {
  newBuild,
  canEvolve,
  chooseCards,
  availableCards,
  applyUpgrade,
} from "../src/progression";
import { Game } from "../src/model";
test("Evolution requires a max-level weapon and level-two passive and reuses the slot", () => {
  const b = newBuild("spark");
  assert.equal(canEvolve(b, "spark"), false);
  b.weapons.spark = 5;
  b.passives.bounce = 1;
  assert.equal(canEvolve(b, "spark"), false);
  b.passives.bounce = 2;
  assert.equal(applyUpgrade(b, "evolve:spark"), true);
  assert.equal(Object.keys(b.weapons).length, 1);
  assert.equal(canEvolve(b, "spark"), false);
  assert.equal(applyUpgrade(b, "spark"), false);
});
test("New runs cannot acquire retired weapons, evolutions, or their exclusive passives", () => {
  const { build } = new Game();
  const retired = ["spark", "orbit", "cone", "evolve:spark", "evolve:orbit", "evolve:cone", "bounce", "duration"];
  const offers = availableCards(build, 100, 100, 100);
  for (const id of retired) {
    assert.ok(!offers.some((card) => card.id === id), id);
    assert.equal(applyUpgrade(build, id), false, id);
  }
  assert.ok(offers.some((card) => card.id === "magnet"));
  assert.deepEqual(build.weapons, { katana: 1 });
});
test("Cards are distinct and valid and respect inventory caps", () => {
  for (let i = 0; i < 300; i++) {
    const b = newBuild();
    b.passives = { bounce: 3, magnet: 3, duration: 3, range: 3 };
    const cards = chooseCards(b, 50, 100, 40);
    assert.equal(new Set(cards.map((c) => c.id)).size, cards.length);
    assert.equal(cards.length, 3);
    assert.ok(cards.every((c) => c.id !== "haste" && c.id !== "vitality"));
    for (const c of cards)
      assert.ok(availableCards(b, 50, 100, 40).some((v) => v.id === c.id));
  }
});
test("Choices resolve in sequence and ignore a rapid second click", () => {
  const g = new Game();
  g.restart();
  g.gainXp(100);
  assert.ok(g.pending > 1);
  const t = g.choiceToken;
  const time = g.time;
  g.step(1, { x: 1, z: 0 });
  assert.equal(g.time, time);
  assert.equal(g.choose(0, t), true);
  assert.equal(g.choose(0, t), false);
  assert.equal(g.state, "cards");
});
test("Empty flame is survivable, recovers, and leaves attacks available", () => {
  const g = new Game();
  g.restart();
  g.player.flame = 0;
  g.spawn = 999;
  g.step(1 / 60, { x: 0, z: 0 });
  assert.equal(g.state, "playing");
  assert.ok(g.player.flame > 0);
  assert.equal(g.player.hp, 100);
  assert.equal(g.burst(), false);
  g.player.flame = 50;
  assert.equal(g.burst(), true);
  assert.equal(g.player.flame, 22);
  assert.equal(g.burst(), false);
});
test("Exhausted upgrades offer three valid effects even at full resources", () => {
  const b = newBuild();
  b.weapons = { spark: 5, orbit: 5, cone: 5 };
  b.evolved = ["spark", "orbit", "cone"];
  b.passives = { magnet: 3, duration: 3, haste: 3, range: 3 };
  for (const hp of [50, 100])
    for (const flame of [0, 100]) {
      const a = chooseCards(b, hp, 100, flame);
      assert.equal(a.length, 3);
      assert.equal(new Set(a.map((c) => c.id)).size, 3);
      assert.ok(a.every((c) => applyUpgrade(b, c.id)));
    }
});
test("Restart clears the run and rejects stale cards", () => {
  const g = new Game();
  g.restart();
  g.gainXp(25);
  const old = g.choiceToken;
  g.time = 300;
  g.kills = 42;
  g.pickups.push({ x: 0, z: 0, kind: "ember", value: 3 });
  g.burstCooldown = 5;
  g.restart();
  assert.equal(g.choose(0, old), false);
  assert.equal(g.time, 0);
  assert.equal(g.kills, 0);
  assert.equal(g.pickups.length, 0);
  assert.equal(g.enemies.length, 0);
  assert.equal(g.effects.length, 0);
  assert.equal(g.shots.length, 0);
  assert.equal(g.level, 1);
  assert.equal(g.burstCooldown, 0);
  assert.deepEqual(g.build.weapons, { katana: 1 });
});
