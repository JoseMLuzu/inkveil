import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { atlasManifests, PreviewMotion } from "../src/atlas-motion";
import { narrativeTuning as tuning } from "../src/character-config";
import { C } from "../src/config";
import { updateShots } from "../src/combat";
import { Kind, attackClips } from "../src/enemy-clips";
import { spawnEnemy, updateEnemies } from "../src/enemies";
import { beginAttack } from "../src/enemy-attacks";
import { Game } from "../src/model";
import { enemyTravelTime, narrativeDuring, narrativePassage } from "../src/narrative-pause";
import { applyUpgrade, availableCards, newBuild } from "../src/progression";
import type { Shot } from "../src/types";

const still = { x: 0, z: 0 };
const right = { x: 1, z: 0 };

function setup() {
  const g = new Game(() => 0.5);
  g.restart(undefined, "la_cronista");
  g.spawn = Infinity;
  return g;
}

function close(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-7, `${actual} != ${expected}`);
}

function advance(g: Game, time: number, axis = still) {
  while (g.time + 1e-8 < time) g.step(C.step, axis);
}

function shot(x: number, z: number, speed: number, hostile = true): Shot {
  return { x, z, vx: speed, vz: 0, life: 5, damage: 10, hostile, hits: [], bounces: 0 };
}

test("Cronista starts with an independent 90 health and the shared level-one brush", () => {
  const g = setup();
  assert.equal(g.player.hp, 90);
  assert.deepEqual(g.build.weapons, { brush: 1 });
  g.step(C.step, { x: 1, z: 1 });
  close(Math.hypot(g.player.x, g.player.z), C.speed * C.step);
  g.player.maxHp = 150;
  g.build.passives.movement = 3;
  g.leaveRun();
  g.restart();
  assert.equal(g.player.characterId, "la_cronista");
  assert.equal(g.player.maxHp, 90);
  assert.equal(g.build.passives.movement, undefined);
  g.restart(undefined, "el_borrado");
  assert.equal(g.player.hp, 75);
  assert.deepEqual(g.build.weapons, { disc: 1 });
  g.restart(undefined, "peregrino");
  assert.equal(g.player.hp, 100);
  assert.deepEqual(g.build.weapons, { katana: 1 });
});

test("Persistence follows timed weapons without changing the fixed ultimate timeline", () => {
  const build = newBuild("disc");
  const offers = availableCards(build, 90, 90, 75, "la_cronista");
  assert.ok(!offers.some((card) => card.id === "persistence"));
  assert.ok(!offers.some((card) => card.id === "knockback"));
  assert.ok(!availableCards(build, 100, 100, 75).some((card) => card.id === "persistence"));
  assert.equal(applyUpgrade(build, "persistence", "la_cronista"), false);
  build.weapons.brush = 1;
  assert.ok(applyUpgrade(build, "persistence", "la_cronista"));
});

test("Cronista atlases preserve the eight original anchored cycles and stop in the last direction", () => {
  const manifest = atlasManifests.la_cronista;
  assert.equal(Object.keys(manifest.clips).length, 8);
  for (const [name, clip] of Object.entries(manifest.clips)) {
    const png = readFileSync(new URL(`../public/assets/player/la-cronista/${name}.png`, import.meta.url));
    assert.equal(png.readUInt32BE(16), 3 * manifest.atlasCell);
    assert.equal(png.readUInt32BE(20), 2 * manifest.atlasCell);
    assert.equal(png[25], 6);
    assert.equal(clip.frames.length, 6);
    assert.equal(clip.frames.reduce((sum, frame) => sum + frame.durationMs, 0), name.startsWith("idle") ? 1200 : 560);
    for (const [index, { sourceRect, anchor }] of clip.frames.entries()) {
      assert.equal(sourceRect.x, index % 3 * manifest.sourceCell);
      assert.equal(sourceRect.y, Math.floor(index / 3) * manifest.sourceCell);
      assert.ok(anchor.x > 0 && anchor.x < 1 && anchor.y > 0 && anchor.y < 1);
    }
  }
  const motion = new PreviewMotion("la_cronista");
  for (let i = 0; i < 3; i++) motion.step(0.05, 1, 0);
  assert.equal(motion.clip, "walk_right");
  assert.equal(motion.frame().sourceRect.x, 512);
  motion.step(0.01, 0, -1);
  assert.equal(motion.clip, "walk_back");
  assert.equal(motion.frame().sourceRect.x, 512);
  for (let i = 0; i < 50; i++) motion.step(0.05, 0, -1);
  assert.equal(motion.clip, "idle_back");
});

test("The Last Word locks movement until writing begins and fires one pulse per line", () => {
  const g = setup();
  g.build.weapons = {};
  g.build.passives = { range: 3, damage: 3 };
  assert.equal(g.burst(), false);
  g.ultimateCharge = 100;
  const flame = g.player.flame;
  g.player.x = 1;
  assert.ok(g.burst());
  assert.equal(g.ultimateCharge, 0);
  assert.equal(g.player.flame, flame);
  assert.equal(g.burst(), false);
  assert.equal(g.dash(right), false);
  assert.equal(g.abilities.invulnerable(g.time), false);
  advance(g, tuning.writeAt, right);
  const field = g.abilities.narrativeField!;
  close(g.player.x, 1);
  close(field.x, 1);
  close(field.width, tuning.width * 1.3);
  close(field.depth, tuning.depth * 1.3);

  spawnEnemy(g, Kind.borron);
  spawnEnemy(g, Kind.boss);
  const [enemy, boss] = g.enemies;
  Object.assign(enemy, { x: 1.8, z: 0, hp: 600, speed: 0, timer: 999 });
  Object.assign(boss, { x: 1.4, z: .4, hp: 600, speed: 0, timer: 999 });
  g.bossSpawned = true;
  advance(g, 1.2, right);
  assert.ok(g.player.x > 3);
  assert.equal(field.lines, 1);
  close(enemy.hp, 600 - tuning.referenceDamage * tuning.lineMultiplier * 1.24);
  close(field.x, 1);
  advance(g, tuning.impactAt + .01);
  const damage = tuning.referenceDamage * (3 * tuning.lineMultiplier + tuning.finalMultiplier) * 1.24;
  close(enemy.hp, 600 - damage);
  close(boss.hp, 600 - damage);
  close(enemy.x, 1.8 + tuning.push);
  close(boss.x, 1.4);
  assert.equal(field.lines, 3);
  assert.equal(narrativeDuring(field, g.time, C.step), undefined);
  advance(g, tuning.finishAt + .05);
  assert.equal(g.abilities.narrativeField, undefined);
});

test("The Last Word combines with paint and observes resistant bosses and immune moves", () => {
  const g = setup();
  g.ultimateCharge = 100;
  g.burst();
  const field = g.abilities.narrativeField!;
  spawnEnemy(g, Kind.borron);
  const enemy = g.enemies[0];
  Object.assign(enemy, { x: 0, z: 0, inkSlow: 0.35 });
  close(enemyTravelTime(field, enemy, 1, 0, 1), 0.3);
  enemy.slowImmune = true;
  close(enemyTravelTime(field, enemy, 1, 0, 1), 0.65);
  enemy.slowImmune = false;
  enemy.kind = Kind.boss;
  close(enemyTravelTime(field, enemy, 1, 0, 1), 0.8);
  close(enemyTravelTime(undefined, enemy, 1, 0, 1), 0.65);
  enemy.inkSlow = 0;
  beginAttack(enemy, g.player);
  enemy.attack!.slowImmune = true;
  close(enemyTravelTime(field, enemy, 1, 0, 1), 1);
});

test("Chasing slows while attack clocks, danger areas and enemy health keep their normal rules", () => {
  const g = setup();
  g.build.weapons = {};
  g.ultimateCharge = 100;
  g.burst();
  advance(g, 0.8);
  g.player.x = 7;
  spawnEnemy(g, Kind.borron);
  const enemy = g.enemies[0];
  Object.assign(enemy, { x: 0, z: 0, speed: 2, timer: 9 });
  const hp = enemy.hp;
  updateEnemies(g, 0.05);
  close(enemy.x, 0.035);
  close(enemy.timer, 8.95);
  assert.equal(enemy.hp, hp);
  enemy.x = 3;
  updateEnemies(g, 0.05);
  close(enemy.x, 3.1);

  spawnEnemy(g, Kind.recorte);
  const elite = g.enemies[1];
  Object.assign(elite, { x: 0.4, z: 0 });
  beginAttack(elite, g.player);
  const event = attackClips[Kind.recorte]!.event;
  updateEnemies(g, event);
  assert.ok(elite.attack?.fired);
  assert.ok(g.effects.some((effect) => effect.kind === "paper-wave"));
});

test("Ultima Palabra leaves enemy projectiles moving normally through the field", () => {
  const g = setup();
  g.ultimateCharge = 100;
  g.burst();
  advance(g, .8);
  g.player.z = 8;
  const hostile = shot(-4, 0, 12);
  const friendly = shot(-4, 0, 12, false);
  g.shots.push(hostile, friendly);
  g.time = 1.8;
  updateShots(g, 1);
  close(hostile.x, 8);
  close(friendly.x, 8);
  assert.equal(hostile.vx, 12);
  assert.equal(hostile.life, 4);
});

test("Sweeping a field boundary accounts for cast completion and expiry within a step", () => {
  const field = { x: 0, z: 0, width: 4, depth: 2, activeAt: 1, expiresAt: 2 };
  close(narrativePassage(field, 0, 0, 1, 0, 0.4, 0.4, 0.8)!.elapsed, 0.28);
  close(narrativePassage(field, 0, 0, 1, 0, 0.4, 0.4, 1.8)!.elapsed, 0.28);
  assert.equal(narrativePassage(field, 0, 0, 1, 0, 0.4, 0.4, 2), undefined);
});

test("Pausing, dying, leaving and restarting clear or freeze the right field state", () => {
  const g = setup();
  g.ultimateCharge = 100;
  g.burst();
  advance(g, 0.1);
  const field = g.abilities.narrativeField;
  const cooldown = g.burstCooldown;
  g.state = "paused";
  g.step(1, right);
  assert.equal(g.abilities.narrativeField, field);
  assert.equal(g.burstCooldown, cooldown);
  close(g.time, 0.1);
  g.state = "playing";
  assert.ok(g.takeDamage(100));
  assert.equal(g.abilities.narrativeField, undefined);
  g.step(C.step, still);
  assert.equal(g.state, "lost");
  g.restart();
  g.spawn = Infinity;
  g.ultimateCharge = 100;
  assert.ok(g.burst());
  advance(g, 0.5);
  g.leaveRun();
  assert.equal(g.abilities.narrativeField, undefined);
  g.restart();
  assert.equal(g.burstCooldown, 0);
  assert.equal(g.abilities.narrativeField, undefined);
});
