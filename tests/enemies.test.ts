import { test } from "node:test";
import assert from "node:assert/strict";
import { C } from "../src/config";
import {
  Kind,
  attackClips,
  clipFrame,
  enemyTuning,
  puddleRadius,
} from "../src/enemy-clips";
import { spawnEnemy, updateEnemies } from "../src/enemies";
import { updateEnemyHazards } from "../src/enemy-attacks";
import { Game } from "../src/model";
import { FixedClock } from "../src/loop";

const still = { x: 0, z: 0 };
const fresh = () => {
  const g = new Game(() => 0.4);
  g.restart();
  g.build.weapons = {};
  g.spawn = 9999;
  return g;
};

function put(g: Game, kind: number, x: number, z = 0) {
  spawnEnemy(g, kind);
  const enemy = g.enemies.at(-1)!;
  Object.assign(enemy, { x, z, timer: 0, speed: 0 });
  return enemy;
}

function step(g: Game, ticks: number) {
  for (let i = 0; i < ticks; i++) g.step(C.step, still);
}

test("Borrón golpea tras 220 ms una sola vez y se puede esquivar", () => {
  for (const dodged of [false, true]) {
    const g = fresh();
    put(g, Kind.borron, 1.2);
    step(g, 14);
    assert.equal(g.player.hp, 100);
    if (dodged) g.player.z = 2;
    step(g, 1);
    assert.equal(g.player.hp, dodged ? 100 : 92);
    step(g, 38);
    assert.equal(g.player.hp, dodged ? 100 : 92);
  }
});

test("Recorte fija el círculo, avisa 900 ms y aplica un único golpe en el cuarto dibujo", () => {
  const clip = attackClips[Kind.recorte]!;
  assert.equal(clipFrame(clip.frames, 0.899), 2);
  assert.equal(clipFrame(clip.frames, 0.9), 3);
  assert.equal(clipFrame(clip.frames, 1), 4);
  for (const outside of [false, true]) {
    const g = fresh();
    const e = put(g, Kind.recorte, 3);
    step(g, 54);
    assert.deepEqual([e.x, e.z, e.attack?.fired], [3, 0, false]);
    if (outside) g.player.x = 3 + enemyTuning.recorte.radius + 0.01;
    step(g, 1);
    assert.equal(g.player.hp, outside ? 100 : 75);
    assert.equal(g.effects.filter((fx) => fx.kind === "paper-wave").length, 1);
    step(g, 48);
    assert.equal(e.attack, undefined);
    assert.equal(g.player.hp, outside ? 100 : 75);
  }
});

test("Tachón guarda su dirección y la colisión barrida aplica daño una sola vez", () => {
  const g = fresh();
  const e = put(g, Kind.tachon, -4);
  updateEnemies(g, C.step);
  g.player.x = -1;
  updateEnemies(g, 0.65);
  assert.ok(e.x > -3 && e.z === 0);
  updateEnemies(g, 0.25);
  assert.ok(e.x > 0 && e.z === 0);
  assert.equal(g.player.hp, 86);
  assert.equal(g.bleedTicks, 3);
  g.player.invincible = 0;
  updateEnemies(g, 0.06);
  assert.equal(g.player.hp, 86);
});

test("el sangrado tiene tres pulsos a 30, 60 y 144 FPS y usa su propio reloj", () => {
  for (const fps of [30, 60, 144]) {
    const g = fresh();
    g.bleedTicks = 3;
    g.bleedAt = 1;
    g.player.invincible = 5;
    const clock = new FixedClock();
    for (let i = 0; i < fps * 3; i++)
      clock.advance(1 / fps, () => g.step(C.step, still));
    assert.equal(g.player.hp, 91);
    assert.equal(g.bleedTicks, 0);
  }
});

test("Errata crea un proyectil separado al completar la preparación y colisiona en vuelo", () => {
  const g = fresh();
  put(g, Kind.errata, 5);
  step(g, 27);
  assert.equal(g.shots.length, 0);
  step(g, 1);
  assert.equal(g.shots.length, 1);
  const shot = g.shots[0];
  assert.equal(shot.style, "errata");
  assert.ok(shot.x < 5 && shot.life <= 2.5 && shot.life > 2.45);
  step(g, 45);
  assert.equal(g.player.hp, 82);
  assert.equal(g.shots.length, 0);
});

test("el Devorador lanza un globo a la zona anunciada y los charcos no acumulan pulsos", () => {
  const g = fresh();
  put(g, Kind.devorador, 5);
  step(g, 39);
  assert.equal(g.inkHazards.length, 0);
  step(g, 1);
  const zone = g.inkHazards[0];
  assert.ok(zone.lands > g.time);
  assert.deepEqual([zone.x, zone.z], [0, 0]);
  assert.equal(g.player.hp, 100);
  g.inkHazards.push({ ...zone });
  step(g, 51);
  assert.equal(g.player.hp, 100);
  step(g, 2);
  assert.equal(g.player.hp, 96);
  g.player.x = 25;
  step(g, 186);
  assert.equal(g.inkHazards.length, 0);
  assert.equal(g.puddleContact, 0);
  assert.ok(puddleRadius(0.15) < puddleRadius(1));
  assert.ok(puddleRadius(3.4) < puddleRadius(1));
});

test("pausa, derrota del atacante y reinicio cancelan ataques pendientes", () => {
  const g = fresh();
  const e = put(g, Kind.errata, 5);
  step(g, 4);
  g.state = "paused";
  const age = e.attack!.age;
  step(g, 70);
  assert.equal(e.attack!.age, age);
  g.state = "playing";
  e.hp = 0;
  step(g, 60);
  assert.equal(g.shots.length, 0);
  g.bleedTicks = 3;
  g.bleedAt = 1;
  g.inkHazards.push({ x: 0, z: 0, fromX: 0, fromZ: 0, lands: 2 });
  g.restart();
  updateEnemyHazards(g, C.step);
  assert.deepEqual(g.inkHazards, []);
  assert.equal(g.bleedTicks, 0);
  assert.equal(g.puddleContact, 0);
});
