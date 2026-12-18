import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { relicAnimations, relicAnimationAge, relicAnimationDuration, relicColumns, relicCell, relicFrameRate } from "../src/relic-animation";
import { relics, Relic } from "../src/relics";
import { Game } from "../src/model";
import { tuning } from "../src/relic-combat";

test("Each redesigned relic icon is a unique 512 pixel RGBA image matching the catalog ID", () => {
  const icons = new Set<string>();
  for (const relic of relics) {
    assert.equal(relic.icono, `arte/${String(relic.id).padStart(2, "0")}.png`);
    const png = readFileSync("public/assets/relics/" + relic.icono);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [512, 512, 6]);
    icons.add(png.toString("base64"));
  }
  assert.equal(icons.size, 18);
});

test("Every relic activation atlas matches its frame count, duration and catalog ID", () => {
  assert.equal(relicAnimations.length, relics.length);
  for (const clip of relicAnimations) {
    assert.equal(clip.nombre, relics[clip.id].nombre);
    assert.equal(clip.frames / relicFrameRate, clip.duracionSegundos);
    const png = readFileSync("public/assets/relics/" + clip.archivo);
    assert.equal(png.readUInt32BE(16), relicColumns * relicCell[0]);
    assert.equal(png.readUInt32BE(20), Math.ceil(clip.frames / relicColumns) * relicCell[1]);
    assert.equal(png[25], 6);
  }
});

test("Wither stays in its preparation animation until the real blast", () => {
  assert.equal(relicAnimationAge(Relic.Wither, tuning.witherSeconds), 1.02);
  const duration = relicAnimationDuration(Relic.Wither, tuning.witherSeconds);
  assert.ok(Math.abs(relicAnimationAge(Relic.Wither, duration, tuning.witherSeconds) - 1.65) < 1e-8);
});

test("The echo cue keeps a target snapshot and expires on the simulation clock", () => {
  const g = new Game(() => 0);
  g.restart();
  g.build.relics = { [Relic.Author]: 1 };
  const target = { x: 4, z: -2, id: 7 };
  assert.equal(g.relic.plan(g, target).length, 1);
  target.x = 8;
  target.id = 11;
  g.time = .3;
  g.relic.release(g);
  const cue = g.relic.cues[0];
  assert.deepEqual(cue.targetPoint, {x:4,z:-2});
  assert.equal(cue.target, 7);
  g.time = cue.at + 1.5;
  g.relic.tick(g);
  assert.equal(g.relic.cues.length, 1);
  g.time = cue.at + relicAnimationDuration(Relic.Author);
  g.relic.tick(g);
  assert.equal(g.relic.cues.length, 0);
});
