import assert from "node:assert/strict";
import test from "node:test";
import { dashTuning } from "../src/character-config";
import { Game } from "../src/model";

test("The dash ring follows simulation time and resets with the run", () => {
  const g = new Game();
  g.restart();
  const progress = () => g.abilities.dashProgress(g.time);
  assert.equal(progress(), 1);
  assert.ok(g.dash({x:1,z:0}));
  assert.equal(progress(), 0);
  assert.equal(g.abilities.canDash(g), false);
  g.time += dashTuning.cooldown / 2;
  assert.equal(progress(), .5);
  g.state = "paused";
  g.step(1/60, {x:0,z:0});
  assert.equal(progress(), .5);
  g.restart();
  assert.equal(progress(), 1);
  assert.ok(g.abilities.canDash(g));
});

test("A ready special stays visible but cannot fire during a choice", () => {
  const g = new Game();
  g.restart();
  assert.ok(g.canBurst());
  g.state = "cards";
  assert.ok(g.burstReady());
  assert.equal(g.canBurst(), false);
  assert.equal(g.burst(), false);
  assert.equal(g.burstCooldown, 0);
});
