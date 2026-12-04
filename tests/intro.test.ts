import assert from "node:assert/strict";
import { test } from "node:test";
import {
  impactAt,
  introArt,
  introPose,
  IntroTimeline,
} from "../src/intro-timeline";

test("la pluma suelta una sola gota que cae hasta el punto de aparición", () => {
  const { timeline } = introArt;
  assert.equal(introPose(0).drop, undefined);
  assert.equal(introPose(impactAt).drop?.frame, 4);
  const bead = introPose(timeline.fall[0] - 0.001).drop!;
  const start = introPose(timeline.fall[0]).drop!;
  const late = introPose(impactAt - 0.001).drop!;
  assert.equal(bead.top, true);
  assert.equal(start.top, false);
  assert.ok(start.y < late.y && late.y > -1 && late.y <= 0);
  assert.equal(start.x, 0);
  assert.equal(introPose(impactAt).reveal, 0);
  assert.equal(introPose(3.9).quill, false);
  assert.ok(introPose(3.9).reveal > 0);
});

test("el impacto solo se emite una vez y el reloj limita saltos largos", () => {
  const intro = new IntroTimeline();
  assert.equal(intro.advance(10), false);
  assert.equal(intro.elapsed, 0.1);
  let impacts = 0;
  for (let i = 0; i < 120; i++) if (intro.advance(1 / 20)) impacts++;
  assert.equal(impacts, 1);
  assert.equal(intro.done, true);
  assert.equal(introPose(intro.elapsed).reveal, 1);
});
