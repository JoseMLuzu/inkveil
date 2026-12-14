import test from "node:test";
import assert from "node:assert/strict";
import { economy, Legacy, upgrades } from "../src/legacy";
import { Game } from "../src/model";
import { C } from "../src/config";
import { weaponPower } from "../src/player";

const still = { x: 0, z: 0 };

test("collected seals settle once on defeat and purchases persist across reloads", () => {
  let data = "";
  const save = {
    getItem: () => data || null,
    setItem: (_key: string, value: string) => {
      data = value;
    },
  };
  const g = new Game(Math.random, new Legacy(save));
  g.restart();
  g.spawn = 999;
  g.drop(0, 0, "coin", 55);
  g.step(C.step, still);
  assert.equal(g.coins, 55);
  assert.equal(g.xp, 0);
  assert.equal(g.legacy.balance, 0);
  assert.equal(g.buyUpgrade("damage"), false);
  g.player.hp = 0;
  g.step(C.step, still);
  g.step(C.step, still);
  assert.equal(g.legacy.balance, 55);
  assert.ok(g.buyUpgrade("vitality"));
  assert.equal(g.buyUpgrade("vitality"), false);
  const loaded = new Legacy(save);
  assert.equal(loaded.balance, 40);
  assert.equal(loaded.levels.vitality, 1);
  g.restart();
  assert.equal(g.coins, 0);
  assert.equal(g.player.hp, 105);
});

test("victory adds one bonus and unfinished or practice runs earn nothing", () => {
  const g = new Game();
  g.restart();
  g.coins = 20;
  g.leaveRun();
  assert.equal(g.legacy.balance, 0);
  for (const practice of ["max:katana", ""]) {
    g.practice = practice;
    g.restart();
    g.coins = 7;
    g.time = C.duration;
    g.bossSpawned = g.bossDead = true;
    g.step(C.step, still);
    g.step(C.step, still);
    assert.equal(g.state, "won");
    assert.equal(g.legacy.balance, practice ? 0 : economy.victory + 7);
  }
});

test("the roster shares capped ranks without stacking on restarts", () => {
  const g = new Game();
  g.legacy.credit(upgrades.length * economy.prices.reduce((a,b)=>a+b,0));
  for (const id of upgrades) {
    for (const price of economy.prices) {
      const before = g.legacy.balance;
      assert.ok(g.buyUpgrade(id));
      assert.equal(g.legacy.balance, before - price);
    }
    assert.equal(g.buyUpgrade(id), false);
  }
  for (const id of ["peregrino", "el_borrado", "la_cronista", "el_cartografo", "peregrino"] as const) {
    g.restart(undefined, id);
    const p = g.player;
    assert.equal(p.hp, g.character.health + 25);
    assert.equal(p.hp, p.maxHp);
    assert.equal(weaponPower(p), C.basePower * 1.2);
    assert.equal(p.movementBonus, 1.1);
    assert.equal(p.magnetBonus, 1.3);
    g.spawn = 999;
    const x = p.x;
    g.drop(x + 1.8, p.z, "coin", 1);
    g.step(C.step, { x: 1, z: 0 });
    assert.ok(Math.abs(p.x - x - C.speed * C.step * g.character.movement * 1.1) < 1e-6);
    assert.ok(g.pickups[0].x < x + 1.8);
  }
});

test("invalid saves and blocked storage keep purchases usable in memory", () => {
  const legacy = new Legacy({
    getItem: () => '{"balance":-1,"levels":{"damage":100,"movement":"1"}}',
    setItem: () => {
      throw Error("quota");
    },
  });
  assert.equal(legacy.balance, 0);
  assert.equal(legacy.levels.movement, 0);
  assert.equal(legacy.levels.damage, economy.prices.length);
  legacy.credit(15);
  assert.ok(legacy.temporary);
  assert.ok(legacy.buy("movement"));
  assert.equal(legacy.balance, 0);
});
