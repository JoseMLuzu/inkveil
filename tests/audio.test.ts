import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import sprite from "../src/assets/audio/foley.json";
import { C } from "../src/config";
import { CombatFeedback } from "../src/feedback";
import { Game } from "../src/model";
import { spawnEnemy } from "../src/enemies";
import { inkWeaponIds } from "../src/ink-config";
import { fusionIds } from "../src/fusion-config";
import { defaultMix, readMix, saveMix } from "../src/audio-settings";

test("All effect slices contain audible samples and have isolated boundaries", () => {
  const wav = readFileSync(new URL("../src/assets/audio/foley.wav", import.meta.url));
  assert.equal(wav.toString("ascii", 8, 12), "WAVE");
  const rate = wav.readUInt32LE(24);
  assert.equal(wav.readUInt16LE(22), 1);
  assert.equal(wav.readUInt16LE(34), 16);
  const data = wav.indexOf("data") + 8;
  let previous = data;
  for (const [name, [start, duration]] of Object.entries(sprite)) {
    const first = data + 2 * Math.round(start * rate);
    const last = first + 2 * Math.round(duration * rate);
    assert.ok(first >= previous && last <= wav.length, name);
    assert.ok(Math.abs(wav.readInt16LE(first)) < 5 && Math.abs(wav.readInt16LE(last - 2)) < 5, name);
    let peak = 0;
    for (let i = first; i < last; i += 2) peak = Math.max(peak, Math.abs(wav.readInt16LE(i)));
    assert.ok(peak > 4800 && peak < 32767, name);
    previous = last;
  }
});

function target(g: Game) {
  spawnEnemy(g, 0);
  Object.assign(g.enemies[0], { x: g.player.x + 2, z: g.player.z, speed: 0, hp: 99999, maxHp: 99999, timer: 100 });
  g.spawn = 999;
}

test("Every ink weapon emits an action cue from its actual release or contact", () => {
  for (const id of inkWeaponIds) {
    const g = new Game(() => .5);
    g.restart(id);
    for (let i = 0; i < 45; i++) g.step(C.step, { x: 0, z: 0 });
    assert.ok(!g.feedback.specials.some(c => c.kind === id), id);
    target(g);
    for (let i = 0; i < 300 && !g.feedback.specials.some(c => c.kind === id); i++)
      g.step(C.step, { x: 0, z: 0 });
    assert.ok(g.feedback.specials.some(c => c.kind === id), id);
    g.restart(id);
    assert.equal(g.feedback.specials.length, 0);
  }
});

test("The first hit of every fused weapon has its own cue and pause never repeats it", () => {
  for (const id of fusionIds) {
    const g = new Game(() => .5);
    g.practice = "fusion:" + id;
    g.restart();
    target(g);
    for (let i = 0; i < 36; i++) g.step(C.step, { x: 0, z: 0 });
    g.state = "paused";
    g.step(1, { x: 0, z: 0 });
    assert.equal(g.feedback.specials.filter(c => c.kind === id).length, 1, id);
  }
});

test("Multiple contacts are coalesced without changing the visible combat seed", () => {
  const f = new CombatFeedback();
  for (let i = 0; i < 40; i++) f.special("kusarigama", 0);
  assert.equal(f.specials.length, 1);
  assert.equal(f.emit("hit", 0, 0, 0).seed, 1);
  for (let i = 0; i < 100; i++) f.special("warning", i);
  assert.equal(f.specials.length, 64);
  f.expire(100);
  assert.equal(f.specials.length, 0);
});

test("Stored audio preferences survive reloads and reject corrupt levels", () => {
  let saved = "";
  const before = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: () => saved, setItem: (_key: string, value: string) => { saved = value; },
  } });
  try {
    assert.deepEqual(readMix(), defaultMix);
    const settings = { enabled: false, music: 0, effects: 97 };
    saveMix(settings);
    assert.deepEqual(readMix(), settings);
    saved = '{"enabled":3,"music":-1,"effects":101}';
    assert.deepEqual(readMix(), defaultMix);
  } finally {
    if (before) Object.defineProperty(globalThis, "localStorage", before);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
