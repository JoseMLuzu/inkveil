import { strict as assert } from "node:assert";
import { test } from "node:test";
import { C } from "../src/config";
import { Game } from "../src/model";
import type { CharacterId } from "../src/character-config";

const still = { x: 0, z: 0 };

function run(id: CharacterId) {
  const game = new Game(() => 0.5);
  game.restart(undefined, id);
  game.spawn = 999;
  game.build.weapons = {};
  return game;
}

function advance(game: Game, until: number) {
  while (game.time + 1e-8 < until) game.step(C.step, still);
}

test("The Pilgrim emits one charge and release and records only erased hostile shots", () => {
  const game = run("peregrino");
  const shot = { x: 3, z: 0, vx: 0, vz: 0, life: 5, damage: 12, hits: [], bounces: 0 };
  game.shots.push({ ...shot, hostile: true }, { ...shot, hostile: false });
  assert.ok(game.burst());
  assert.equal(game.burst(), false);
  advance(game, .58);
  assert.deepEqual(game.feedback.specials.map((cue) => cue.kind), ["page-gather", "page-release"]);
  assert.equal(game.blankPage!.erased.length, 1);
  assert.equal(game.blankPage!.erased[0].x, 3);
  assert.equal(game.shots[0].hostile, false);
});

test("Tachadura emits one cue per sweep and one seam on the simulation clock across a pause", () => {
  const game = run("el_borrado");
  game.ultimateCharge = 100;
  game.burst({ x: 1, z: 0 });
  advance(game, .33);
  assert.deepEqual(game.feedback.specials.map((cue) => cue.kind), ["ink-gather", "ink-dash"]);
  game.state = "paused";
  game.step(1, still);
  assert.ok(!game.feedback.specials.some((cue) => cue.kind === "ink-seam"));
  game.state = "playing";
  advance(game, 1.36);
  const seams = game.feedback.specials.filter((cue) => cue.kind === "ink-seam");
  assert.equal(seams.length, 1);
  assert.ok(seams[0].at >= 1.3 - 1e-8 && seams[0].at <= 1.3 + C.step);
});

test("The quill, seal and impact each emit a cue and restart drops the previous cast", () => {
  const game = run("la_cronista");
  game.ultimateCharge = 100;
  game.burst();
  advance(game, .37);
  assert.deepEqual(game.feedback.specials.map((cue) => cue.kind), ["quill-write", "margin-seal"]);
  advance(game, 2.48);
  assert.deepEqual(game.feedback.specials.map((cue) => cue.kind), ["quill-line", "margin-impact"]);
  game.restart();
  assert.deepEqual(game.feedback.specials, []);
  assert.equal(game.abilities.narrativeField, undefined);
});
