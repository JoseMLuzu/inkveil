import { test } from "node:test";
import assert from "node:assert/strict";
import { CombatFeedback, weaponFeedback } from "../src/feedback";

test("un pulso de fusión refuerza el golpe y evita sacudidas encadenadas", () => {
  const feedback = new CombatFeedback();
  feedback.impact(2, 0, 1, 0.34);
  feedback.impact(4, 3, 1, 0.91);
  feedback.impact(2, 0, 1 + weaponFeedback.impactGap / 2, 0.7);
  assert.deepEqual(feedback.cues.map(({ x, z, amount }) => [x, z, amount]), [[4, 3, 0.91]]);
  feedback.impact(1, 1, 1 + weaponFeedback.impactGap * 2, 0.4);
  assert.equal(feedback.cues.length, 2);
  feedback.clear();
  feedback.impact(2, 0, 0, 0.4);
  assert.equal(feedback.cues.length, 1);
});

test("una horda de impactos normales no descarta la sacudida principal", () => {
  const feedback = new CombatFeedback();
  feedback.impact(0, 0, 4, 0.91);
  for (let i = 0; i < 200; i++) feedback.emit("ink-hit", 0, 0, 4, 110);
  assert.equal(feedback.cues.length, 64);
  assert.equal(feedback.cues.filter((cue) => cue.kind === "impact").length, 1);
  feedback.expire(5);
  assert.equal(feedback.cues.length, 0);
});
