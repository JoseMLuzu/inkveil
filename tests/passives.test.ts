import { test } from "node:test";
import assert from "node:assert/strict";
import { C } from "../src/config";
import { hurt } from "../src/combat";
import { spawnEnemy } from "../src/enemies";
import { Kind } from "../src/enemy-clips";
import { inkStatus, inkWeapons, kusarigama } from "../src/ink-config";
import { Game } from "../src/model";
import { attackIntervalScale } from "../src/passive-config";
import { applyUpgrade, availableCards, fuse, newBuild } from "../src/progression";

const still = { x: 0, z: 0 };
const near = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} vs ${expected}`);
function enemy(g: Game, x: number, hp = 1000, kind = Kind.borron) {
  spawnEnemy(g, kind);
  const e = g.enemies.at(-1)!;
  Object.assign(e, { x, z: 0, hp, maxHp: hp, speed: 0, timer: 999 });
  return e;
}
function advance(g: Game, until: number) {
  while (g.time < until - 1e-8) g.step(C.step, still);
}

test("Passive offers follow direct and timed sources and respect four slots after fusion", () => {
  const b = newBuild("brush");
  const offers = () => availableCards(b, 100, 100, 100).map((c) => c.id);
  assert.ok(offers().includes("persistence"));
  assert.ok(offers().includes("vitalInk"));
  assert.ok(offers().includes("knockback"));
  assert.equal(applyUpgrade(b, "critical"), false);
  b.weapons = { katana: 5, pistols: 5 };
  b.passives = { critical: 1, persistence: 1, haste: 3, vitality: 3 };
  assert.ok(fuse(b, "crossfire_script"));
  assert.deepEqual(Object.keys(b.passives).sort(), ["critical", "haste", "persistence", "vitality"]);
  assert.ok(offers().includes("persistence"));
  assert.ok(offers().includes("critical"));
  assert.ok(!offers().includes("damage"));
  assert.ok(!offers().includes("haste"));
  assert.equal(applyUpgrade(b, "movement"), false);
});

test("Vital Ink counts confirmed kills once, consumes full-health groups and resets", () => {
  const g = new Game(() => .8);
  g.restart();
  g.spawn = 999;
  g.build.weapons = {};
  assert.ok(applyUpgrade(g.build, "vitalInk"));
  assert.equal(applyUpgrade(g.build, "vitalInk"), false);
  const kill = (n: number) => {
    const targets = Array.from({ length: n }, () => enemy(g, 7, 1));
    for (const e of targets) {
      hurt(g, e, 1, "quiet");
      hurt(g, e, 1, "quiet");
    }
    g.step(C.step, still);
  };
  kill(20);
  g.player.hp = 50;
  kill(19);
  assert.equal(g.player.hp, 50);
  kill(1);
  assert.equal(g.player.hp, 51);
  kill(45);
  assert.equal(g.player.hp, 53);
  kill(15);
  assert.equal(g.player.hp, 54);
  kill(19);
  g.restart();
  g.build.passives.vitalInk = 1;
  g.spawn = 999;
  g.player.hp = 50;
  kill(1);
  assert.equal(g.player.hp, 50);
});

test("Movement and pickup modifiers update immediately and leave manuscript attraction unchanged", () => {
  const g = new Game(() => .8);
  g.restart();
  g.spawn = 999;
  g.build.passives = { movement: 3, magnet: 3 };
  g.step(C.step, { x: 1, z: 1 });
  near(Math.hypot(g.player.x, g.player.z), C.speed * C.step * 1.15);
  const pickups = (["xp", "ember", "manuscript"] as const).map((kind) => ({ kind, value: 1, x: g.player.x + 2.1, z: g.player.z }));
  g.pickups.push(...pickups);
  g.step(C.step, still);
  near(pickups[0].x, g.player.x + 2.1 - 10 * C.step);
  near(pickups[1].x, pickups[0].x);
  near(pickups[2].x, g.player.x + 2.1);
});

test("Katana snapshots damage and duration, and only the direct cut can crit", () => {
  const g = new Game(() => 0);
  g.restart();
  g.spawn = 999;
  g.build.passives = { damage: 3, critical: 3, persistence: 3, haste: 3 };
  const e = enemy(g, 2);
  g.step(C.step, still);
  const cast = g.inkCasts.katana!;
  const spec = inkWeapons.katana;
  near(cast.events[0], spec.windup);
  near(g.inkReady.katana! - cast.starts, (cast.duration + spec.levels[0].cooldown) * attackIntervalScale(g.build.passives));
  g.build.passives = {};
  advance(g, cast.starts + spec.windup);
  near(1000 - e.hp, cast.damage * 1.5);
  const bleed = e.ink!.bleed!;
  near(bleed.ends - (bleed.next - inkStatus.bleed.interval), inkStatus.bleed.duration * 1.3);
  g.build.weapons = {};
  const before = e.hp;
  advance(g, bleed.next);
  near(before - e.hp, inkStatus.bleed.damagePerStack * 1.24);
});

test("The kusarigama rotates faster and heavy impact respects boss resistance", () => {
  const g = new Game(() => .8);
  g.restart("kusarigama");
  g.spawn = 999;
  g.build.passives = { haste: 3, knockback: 3 };
  g.step(C.step, still);
  near(g.kusarigamaAngle, C.step * kusarigama.levels[0].angularSpeed / .76);
  g.build.weapons = {};
  const target = enemy(g, 2);
  const boss = enemy(g, -2, 1000, Kind.boss);
  g.bossSpawned = true;
  assert.ok(g.burst());
  advance(g, g.time + .8);
  near(target.x, 2 + C.burstPush * 1.45);
  near(boss.x, -2);
});
