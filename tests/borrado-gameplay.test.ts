import { test } from "node:test";
import assert from "node:assert/strict";
import { archiveStacks, clearOfStacks } from "../src/archive-layout";
import { dashTuning, playerRadius, tachaduraImpact, tachaduraTravelEnd, tachaduraTuning as tuning, ultimateCharge } from "../src/character-config";
import { C } from "../src/config";
import { Kind } from "../src/enemy-clips";
import { spawnEnemy } from "../src/enemies";
import { FixedClock } from "../src/loop";
import { Game } from "../src/model";

const right = { x: 1, z: 0 };
const still = { x: 0, z: 0 };
function game() {
  const g = new Game(() => 0.5);
  g.restart(undefined, "el_borrado");
  g.spawn = 999;
  g.build.weapons = {};
  return g;
}
function target(g: Game, x: number, z = 0, hp = 500) {
  spawnEnemy(g, Kind.borron);
  const e = g.enemies.at(-1)!;
  Object.assign(e, { x, z, hp, maxHp: hp, speed: 0, radius: .18, timer: 999 });
  return e;
}
function advance(g: Game, time: number, axis = still) {
  while (g.time + 1e-8 < time) g.step(C.step, axis);
}
function near(a: number, b: number) {
  assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
}

test("The three characters start with independent stats, normal dash and starter weapons", () => {
  const g = new Game(() => 0.5);
  for (const [id, hp, weapon, speed] of [
    ["peregrino", 100, "katana", 1], ["el_borrado", 75, "disc", 1.1], ["la_cronista", 90, "brush", 1],
  ] as const) {
    g.restart(undefined, id);
    assert.equal(g.player.hp, hp);
    assert.deepEqual(g.build.weapons, { [weapon]: 1 });
    assert.equal(g.ultimateCharge, id === "peregrino" ? 0 : 30);
    g.spawn = 999;
    g.step(C.step, { x: 1, z: 1 });
    near(Math.hypot(g.player.x, g.player.z), C.speed * speed * C.step);
    const prev = g.player.x;
    assert.ok(g.dash(right));
    assert.ok(g.takeDamage(1, true));
    advance(g, .26);
    near(g.player.x - prev, dashTuning.distance);
    assert.equal(g.dash(right), false);
  }
});

test("Charge comes from ordinary kills, caps at one cast and never regenerates with time", () => {
  const g = game();
  assert.equal(g.burst(right), false);
  assert.equal(g.ultimateCharge, 30);
  advance(g, 2);
  near(g.ultimateCharge, 30);
  g.drop(0, 0, "xp", 1);
  g.step(C.step, still);
  near(g.ultimateCharge, 30);
  g.drop(0, 0, "coin", 13);
  g.step(C.step, still);
  near(g.ultimateCharge, 30);
  target(g, 6).hp = 0;
  g.step(C.step, still);
  assert.ok(g.ultimateCharge > 30);
  g.ultimateCharge = 99.99;
  target(g, 6).hp = 0;
  g.step(C.step, still);
  near(g.ultimateCharge, 100);
  g.state = "paused";
  assert.equal(g.burst(right), false);
  g.state = "playing";
  const coins = g.coins;
  assert.ok(g.burst(right));
  assert.equal(g.coins, coins);
  assert.equal(g.ultimateCharge, 0);
  assert.equal(g.burst(right), false);
  assert.equal(g.dash(right), false);
  g.restart();
  near(g.ultimateCharge, ultimateCharge.initial);
});

test("Tachadura sweeps all three legs once and the finisher queries the remaining trail", () => {
  const g = game();
  g.ultimateCharge = 100;
  assert.ok(g.burst(right));
  const cast = g.abilities.tachadura!;
  assert.equal(cast.segments.length, 3);
  near(cast.segments[0].direction.x, 1);
  const onEach = cast.segments.map(({ origin, end }) => target(g, (origin.x + end.x) / 2, (origin.z + end.z) / 2));
  const leaves = target(g, 2.0, 0);
  const enters = target(g, -6, 1);
  advance(g, tachaduraTravelEnd + .04);
  assert.ok(onEach.every((enemy) => enemy.hp === 500 - tuning.referenceDamage));
  assert.equal(leaves.hp, 500 - tuning.referenceDamage);
  near(g.player.x, cast.segments.at(-1)!.end.x);
  near(g.player.z, cast.segments.at(-1)!.end.z);
  leaves.z = -3;
  enters.x = 1.3;
  enters.z = 0;
  advance(g, tachaduraImpact + .04, { x: 0, z: -1 });
  for (const enemy of onEach) {
    near(enemy.hp, 500 - tuning.referenceDamage * 4);
    assert.ok(enemy.ink?.bleed);
    near(enemy.ink.bleed.ends - (enemy.ink.bleed.next - .6), 3);
  }
  assert.equal(leaves.hp, 500 - tuning.referenceDamage);
  assert.equal(enters.hp, 500 - tuning.referenceDamage * 3);
  assert.ok(g.player.z < cast.segments.at(-1)!.end.z - 1);
  assert.equal(g.feedback.specials.filter((cue) => cue.kind === "ink-seam").length, 1);
  advance(g, tachaduraImpact + .75);
  assert.equal(g.abilities.tachadura, undefined);
});

test("Shared vertices can receive one hit per pass and only one finisher", () => {
  const g = game();
  g.ultimateCharge = 100;
  g.burst(right);
  const point = g.abilities.tachadura!.segments[0].end;
  const enemy = target(g, point.x, point.z);
  advance(g, tachaduraImpact + .01);
  near(enemy.hp, 500 - tuning.referenceDamage * 5);
});

test("Tachadura respects stacks and arena walls at low and high rendering frame rates", () => {
  for (const fps of [12, 30, 144]) {
    const g = game();
    const stack = archiveStacks[2];
    g.player.x = stack.x - stack.radius - 2;
    g.player.z = stack.z;
    g.ultimateCharge = 100;
    g.burst(right);
    const cast = g.abilities.tachadura!;
    near(cast.segments[0].end.x, stack.x - stack.radius - playerRadius);
    const clock = new FixedClock();
    while (g.time < tachaduraImpact + .1)
      clock.advance(1 / fps, () => {
        g.step(C.step, still);
        assert.ok(clearOfStacks(g.player.x, g.player.z, playerRadius - 1e-7));
      });
    assert.ok(cast.closed);
  }
  const g = game();
  g.player.x = C.arena - 1 - .4;
  g.ultimateCharge = 100;
  g.burst(right);
  const paths = g.abilities.tachadura!.segments;
  near(paths[0].end.x, C.arena - 1);
  near(paths[2].end.x, C.arena - 1);
  assert.equal(paths[1].origin.x, paths[0].end.x);
});

test("A fully blocked leg offers no invulnerability and later valid legs still travel", () => {
  const g = game();
  g.ultimateCharge = 100;
  g.player.x = C.arena - 1;
  g.burst(right);
  advance(g, .36);
  assert.equal(g.abilities.tachadura!.segments[0].distance, 0);
  assert.equal(g.abilities.invulnerable(g.time), false);
  advance(g, .61);
  assert.ok(g.abilities.invulnerable(g.time));
  assert.ok(g.player.x < C.arena - 1);
});

test("Only the travel phases protect El Borrado and a paused or dead caster cannot finish the cast", () => {
  const g = game();
  g.ultimateCharge = 100;
  g.burst(right);
  assert.ok(g.takeDamage(1, true));
  advance(g, .6);
  assert.equal(g.takeDamage(1, true), false);
  const t = g.time;
  g.state = "paused";
  g.step(4, still);
  near(g.time, t);
  g.state = "playing";
  advance(g, 1.05);
  assert.ok(g.takeDamage(100, true));
  const e = target(g, 2, 0);
  g.step(C.step, still);
  assert.equal(g.state, "lost");
  assert.equal(g.abilities.tachadura, undefined);
  assert.equal(g.abilities.invulnerable(g.time), false);
  assert.equal(e.hp, 500);
});

test("Tachadura kills and ultimate bleed yield coins without charging another ultimate", () => {
  const g = game();
  g.ultimateCharge = 100;
  g.burst(right);
  const killed = target(g, 1.5, 0, 10);
  const delayed = target(g, 2.4, 0, tuning.referenceDamage * 4 + 1);
  advance(g, tachaduraImpact + .65);
  assert.ok(killed.ultimateKill && delayed.ultimateKill);
  assert.ok(g.pickups.some((drop) => drop.kind === "coin"));
  assert.equal(g.ultimateCharge, 0);
});
