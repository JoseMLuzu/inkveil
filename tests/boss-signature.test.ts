import assert from "node:assert/strict";
import test from "node:test";
import { AI, C } from "../src/config";
import { signatureTime } from "../src/boss-signature";

const sketch = {
  bossDead: false,
  bossSketch: { x: 0, z: 1 },
  bossEnteredAt: undefined,
  time: C.bossAt - AI.bossDrawing / 2,
};

test("the signature advances only with simulation time during the sketch", () => {
  assert.equal(signatureTime({ ...sketch, bossSketch: undefined }), undefined);
  const halfway = signatureTime(sketch);
  assert.ok(halfway && Math.abs(halfway.ink - 0.5) < 1e-6);
  assert.deepEqual(signatureTime(sketch), halfway);
  assert.equal(signatureTime({ ...sketch, time: C.bossAt })?.ink, 1);
});

test("the completed signature fades after entry and clears on boss death", () => {
  const entered = { ...sketch, bossSketch: undefined, bossEnteredAt: C.bossAt, time: C.bossAt };
  assert.deepEqual(signatureTime(entered), { ink: 1, opacity: 1 });
  const fading = signatureTime({ ...entered, time: C.bossAt + 1 });
  assert.ok(fading && fading.opacity > 0 && fading.opacity < 1);
  assert.equal(signatureTime({ ...entered, time: C.bossAt + 1.2 }), undefined);
  assert.equal(signatureTime({ ...entered, bossDead: true }), undefined);
});
