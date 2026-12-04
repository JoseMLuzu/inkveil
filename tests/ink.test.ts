import { test } from "node:test";
import assert from "node:assert/strict";
import { Game } from "../src/model";
import { C } from "../src/config";
import { spawnEnemy } from "../src/enemies";
import { hurt, shoot, updateShots } from "../src/combat";
import {
  inkStatus,
  inkWeapons,
  kusarigama,
  vitalInk,
  type CastWeaponId,
  type InkWeaponId,
} from "../src/ink-config";
import { addBleed, infect } from "../src/ink-status";
import {
  applyUpgrade,
  availableCards,
  canEvolve,
  newBuild,
} from "../src/progression";
import { FixedClock } from "../src/loop";
import { updateKusarigama } from "../src/kusarigama";
import { power } from "../src/player";
import { sampleRenderMotion } from "../src/render-motion";
import { aimPistol, pistolBarrels, pistolMuzzle } from "../src/pistol-pose";

const still = { x: 0, z: 0 };
function game(weapon: InkWeaponId, level = 1) {
  const g = new Game(() => 0.4);
  g.restart(weapon);
  g.build.weapons[weapon] = level;
  g.spawn = 9999;
  return g;
}
function enemy(g: Game, x: number, z = 0, hp = 1000) {
  spawnEnemy(g, 0);
  const e = g.enemies.at(-1)!;
  Object.assign(e, { x, z, speed: 0, hp, maxHp: hp, timer: 999 });
  return e;
}
function to(g: Game, time: number) {
  while (g.time + 1e-8 < time) g.step(C.step, still);
}
function oneCast(g: Game, weapon: CastWeaponId) {
  to(g, C.step);
  const cast = g.inkCasts[weapon]!;
  assert.ok(cast);
  g.inkReady[weapon] = 999;
  return cast;
}
const approx = (value: number, expected: number) =>
  assert.ok(Math.abs(value - expected) < 1e-6, `${value} != ${expected}`);

test("las seis armas de tinta tienen cinco niveles con daño creciente y cartas para el nivel siguiente", () => {
  for (const id of Object.keys(inkWeapons) as InkWeaponId[]) {
    if (id === "bow" || id === "disc") continue;
    const b = newBuild(id);
    const levels = inkWeapons[id].levels;
    assert.equal(levels.length, 5);
    for (let i = 1; i < levels.length; i++) {
      assert.ok(levels[i].damage > levels[i - 1].damage);
      assert.match(
        availableCards(b, 100, 100, 100).find((card) => card.id === id)!
          .description,
        new RegExp(String(levels[i].damage)),
      );
      assert.equal(applyUpgrade(b, id), true);
    }
    assert.equal(applyUpgrade(b, id), false);
    assert.equal(canEvolve(b, id), false);
  }
  const full = newBuild("inkwell");
  full.weapons.seal = 1;
  full.weapons.brush = 1;
  assert.ok(
    !availableCards(full, 100, 100, 100).some((c) => c.id === "katana"),
  );
});

test("la kusarigama aumenta velocidad y radio, añade una hoja opuesta y activa la cadena en nivel 5", () => {
  const { art } = kusarigama;
  const outward = ((art.pivotY - art.bladeY) * art.scale) / art.frameSize;
  const sideways = ((art.bladeX - art.pivotX) * art.scale) / art.frameSize;
  for (const [index, level] of kusarigama.levels.entries()) {
    const g = game("kusarigama", index + 1);
    g.player.hp = 65;
    const front = enemy(g, level.radius + outward, sideways);
    const opposite = enemy(g, -level.radius - outward, -sideways);
    const underChain = enemy(g, 1.25);
    const offPath = enemy(g, 0, 1.7);
    g.step(C.step, still);
    const damageScale = power(g.player.flame);
    approx(g.kusarigamaAngle, C.step * (index === 0 ? 1.55 : 2.1));
    assert.equal(level.radius, index < 2 ? 1.85 : 2.9);
    approx(front.hp, 1000 - level.damage * damageScale);
    approx(opposite.hp, index >= 3 ? front.hp : 1000);
    approx(underChain.hp, 1000 - (index === 4 ? 11 * damageScale : 0));
    assert.equal(offPath.hp, 1000);
    assert.equal(g.player.hp, 65);
    assert.equal(front.ink?.bleed, undefined);
  }
});

test("la hoja barre al moverse y las dos cadenas comparten intervalo por enemigo", () => {
  const dash = game("kusarigama", 5);
  const swept = enemy(dash, -0.75, 0.32);
  dash.grid.rebuild(dash.enemies);
  updateKusarigama(dash, 0, { x: -8, z: 0 });
  assert.ok(swept.ink?.sickleBladeAt);
  assert.ok(swept.ink?.sickleChainAt);
  approx(swept.hp, 1000 - (36 + 11) * power(dash.player.flame));

  const g = game("kusarigama", 5);
  const overlapping = enemy(g, 0.16, 0);
  g.grid.rebuild(g.enemies);
  updateKusarigama(g, C.step, still);
  approx(overlapping.hp, 1000 - 11 * power(g.player.flame));
  const after = overlapping.hp;
  g.time = kusarigama.hitInterval - 0.01;
  updateKusarigama(g, C.step, still);
  approx(overlapping.hp, after);
  g.time = kusarigama.hitInterval;
  updateKusarigama(g, C.step, still);
  approx(overlapping.hp, after - 11 * power(g.player.flame));
});

test("la kusarigama produce el mismo daño a 30, 60 y 120 FPS con el bucle fijo", () => {
  const runs = [30, 60, 120].map((fps) => {
    const g = game("kusarigama", 5);
    const clock = new FixedClock();
    const near = enemy(g, 1.85, 0.36, 5000);
    const far = enemy(g, 0.1, -4, 5000);
    for (let frame = 0; frame < 4 * fps; frame++)
      clock.advance(1 / fps, () => g.step(C.step, still));
    assert.ok(near.hp < 5000 && far.hp < 5000);
    return [g.kusarigamaAngle, near.hp, far.hp];
  });
  assert.deepEqual(runs[0], runs[1]);
  assert.deepEqual(runs[1], runs[2]);
});

test("la vista interpola movimiento y giro al cruzar una vuelta completa", () => {
  const g = game("kusarigama");
  const clock = new FixedClock();
  const pose = { x: 0, z: 0, time: 0, sickleAngle: 0 };
  g.kusarigamaAngle = Math.PI * 2 - 0.01;
  clock.advance(C.step * 1.5, () => g.step(C.step, { x: 1, z: 0 }));
  sampleRenderMotion(g, clock.alpha, pose);
  approx(pose.x, g.player.x / 2);
  approx(pose.time, C.step / 2);
  approx(pose.sickleAngle, Math.PI * 2 - 0.01 + (C.step * 1.55) / 2);
  assert.ok(g.kusarigamaAngle < 0.1);

  g.state = "paused";
  sampleRenderMotion(g, 0, pose);
  approx(pose.x, g.player.x);
  approx(pose.time, g.time);
  g.restart();
  sampleRenderMotion(g, 0.5, pose);
  assert.deepEqual(pose, { x: 0, z: 0, time: 0, sickleAngle: 0 });
});

test("los cortes respetan el límite visual, la pausa, la muerte y el reinicio", () => {
  const g = game("kusarigama", 5);
  for (let i = 0; i < 20; i++) enemy(g, 3.88, 0.33, 1);
  g.step(C.step, still);
  assert.equal(g.kills, 20);
  assert.equal(g.inkImpacts.length, kusarigama.cutCap);
  const angle = g.kusarigamaAngle;
  g.state = "paused";
  g.step(0.2, { x: 1, z: 0 });
  assert.equal(g.kusarigamaAngle, angle);
  assert.equal(g.inkImpacts.length, kusarigama.cutCap);
  g.state = "playing";
  g.takeDamage(100);
  g.step(C.step, still);
  assert.equal(g.state, "lost");
  assert.equal(g.inkImpacts.length, 0);
  g.restart();
  const recycled = enemy(g, 2.82, 0.33, 1);
  assert.equal(recycled.ink, undefined);
  assert.equal(g.kusarigamaAngle, 0);
  assert.equal(g.inkImpacts.length, 0);
  g.step(C.step, still);
  assert.equal(g.kills, 1);
});

test("katana realiza 1–5 cortes, amplía el arco y detona una vez al final sin curar", () => {
  for (let level = 1; level <= 5; level++) {
    const g = game("katana", level);
    g.player.hp = 65;
    const target = enemy(g, 3.1);
    const flank = enemy(g, 2.4, 2.5);
    const cast = oneCast(g, "katana");
    to(g, cast.starts + cast.events[0] - C.step);
    assert.equal(target.hp, 1000);
    const last = cast.starts + cast.events.at(-1)!;
    to(g, last);
    const bonus = level === 5 ? 5 * inkStatus.bleed.detonationPerStack : 0;
    approx(target.hp, 1000 - level * cast.damage - bonus);
    assert.equal(target.ink?.bleed?.stacks, level);
    assert.equal(flank.hp < 1000, level >= 3);
    assert.equal(g.player.hp, 65);
    if (level === 5)
      assert.equal(
        g.inkImpacts.filter((fx) => fx.weapon === "inkwell").length,
        2,
      );
  }
  assert.ok(
    inkWeapons.katana.levels[3].cooldown < inkWeapons.katana.levels[2].cooldown,
  );
});

test("el sangrado renueva duración y nunca supera cinco acumulaciones", () => {
  const g = game("katana");
  g.build.weapons = {};
  const e = enemy(g, 3);
  for (let i = 0; i < 8; i++) addBleed(e, i * 0.01);
  assert.equal(e.ink?.bleed?.stacks, 5);
  approx(e.ink!.bleed!.ends, 3.07);
  to(g, 0.58);
  assert.equal(e.hp, 1000);
  to(g, 0.6);
  assert.equal(e.hp, 985);
  to(g, 3.1);
  assert.equal(e.ink?.bleed, undefined);
});

test("pistolas alternan, aceleran, disparan juntas y duplican la ráfaga en niveles sucesivos", () => {
  const cooldowns = [];
  for (let level = 1; level <= 5; level++) {
    const g = game("pistols", level);
    enemy(g, 11);
    const cast = oneCast(g, "pistols");
    to(g, cast.starts + cast.events[0]);
    assert.deepEqual(
      g.shots.map((s) => s.ink),
      level < 3 ? ["black"] : ["black", "white"],
    );
    to(g, cast.starts + cast.events.at(-1)!);
    assert.equal(g.shots.length, level >= 4 ? 4 : 2);
    assert.ok(g.shots.every((s) => s.bounces === (level === 5 ? 2 : 0)));
    if (level < 3)
      assert.deepEqual(
        g.shots.map((s) => s.ink),
        ["black", "white"],
      );
    cooldowns.push(inkWeapons.pistols.levels[level - 1].cooldown);
  }
  assert.ok(cooldowns[1] < cooldowns[0]);
});

test("los rebotes eligen tres enemigos distintos y conservan un 70% del daño anterior", () => {
  const g = game("pistols", 5);
  const a = enemy(g, 2);
  const b = enemy(g, 4);
  const c = enemy(g, 4, 1.8);
  const fourth = enemy(g, 7, 2.2);
  g.grid.rebuild(g.enemies);
  shoot(g, 0, 0, 23, 0, 100, false, 2, "black");
  for (let i = 0; i < 60; i++) updateShots(g, C.step);
  approx(a.hp, 900);
  approx(b.hp, 930);
  approx(c.hp, 951);
  assert.equal(fourth.hp, 1000);
  assert.equal(g.shots.length, 0);
});

test("las pistolas giran al cambiar de objetivo y las balas nacen en cada cañón", () => {
  const g = game("pistols", 3);
  const target = enemy(g, 9);
  to(g, 0.05);
  assert.equal(g.pistolAim?.angle, 0);
  target.x = -9;
  to(g, 0.07);
  assert.ok(g.pistolAim!.angle > 0 && g.pistolAim!.angle < Math.PI / 2);
  to(g, 0.75);
  const left = g.shots.filter((shot) => shot.vx < 0 && shot.age! < 0.1);
  assert.equal(left.length, 2);
  for (const shot of left) {
    const flash = g.pistolFlashes[shot.ink === "black" ? 0 : 1]!;
    assert.equal(flash.x < g.player.x, shot.ink === "black");
    approx(shot.x - shot.vx * shot.age!, flash.x);
    approx(shot.z - shot.vz * shot.age!, flash.z);
  }
  g.restart();
  assert.equal(g.pistolAim, undefined);
  assert.deepEqual(g.pistolFlashes, []);
});

test("las pistolas conservan su lado al apuntar en cualquier dirección y aciertan de cerca", () => {
  const player = { x: -3, z: 2 };
  for (const [dx, dz] of [
    [6, 0],
    [-6, 0],
    [0, 6],
    [0, -6],
    [0.1, 0.04],
    [1.59, 0.14],
  ]) {
    const target = { x: player.x + dx, z: player.z + dz };
    for (const barrel of pistolBarrels) {
      const aim = aimPistol(player, target, barrel, 0);
      const muzzle = pistolMuzzle(player, aim, barrel);
      assert.equal(muzzle.x < player.x, barrel === 0);
      assert.ok(Math.abs(muzzle.x - player.x) >= 0.9);
      approx(Math.atan2(target.z - muzzle.z, target.x - muzzle.x), aim.angle);
    }
  }
  const g = game("pistols", 3);
  const nearby = enemy(g, 1.44, 0.21);
  oneCast(g, "pistols");
  to(g, 0.34);
  assert.equal(
    g.feedback.cues.filter((cue) => cue.kind === "ink-hit").length,
    2,
  );
  assert.ok(nearby.hp < 1000);
});

test("la brocha ensancha, prolonga y cruza la pintura según nivel", () => {
  for (let level = 1; level <= 5; level++) {
    const g = game("brush", level);
    enemy(g, 3);
    const cast = oneCast(g, "brush");
    to(g, cast.starts + 0.75);
    assert.equal(g.paint.length, level >= 4 ? 2 : 1);
    const strip = g.paint[0];
    approx(strip.width, inkWeapons.brush.width * (level >= 2 ? 1.25 : 1));
    approx(strip.ends - strip.starts, level >= 3 ? 3 : 2);
    assert.equal(strip.slow, level === 5 ? 0.35 : 0.16);
    if (level >= 4) {
      assert.ok(g.paint[0].angle * g.paint[1].angle < 0);
      const centerZ = (s: typeof strip) =>
        s.z + (Math.sin(s.angle) * s.length) / 2;
      approx(centerZ(g.paint[0]), centerZ(g.paint[1]));
      assert.ok(Math.abs(g.paint[0].z - g.paint[1].z) > 1);
    }
  }
});

test("las franjas superpuestas ralentizan y comparten un solo pulso de daño por objetivo", () => {
  const g = game("brush", 5);
  const e = enemy(g, 3);
  const cast = oneCast(g, "brush");
  to(g, 0.7);
  assert.equal(e.inkSlow, 0.35);
  g.paint.push({ ...g.paint[0] });
  g.player.z = 18;
  to(g, 1.17);
  approx(e.hp, 1000 - cast.damage);
  const snapshot = JSON.stringify([g.time, g.paint, e.ink]);
  g.state = "paused";
  g.step(4, still);
  assert.equal(JSON.stringify([g.time, g.paint, e.ink]), snapshot);
  g.state = "playing";
  to(g, 3.6);
  assert.deepEqual(g.paint, []);
  assert.equal(e.inkSlow, 0);
});

test("Tintero propaga contagio al morir, aumenta su radio y busca dos grupos al nivel 4", () => {
  for (const level of [1, 2, 3]) {
    const g = game("inkwell", level);
    const first = enemy(g, 3);
    const close = enemy(g, 3, 3.04);
    const far = enemy(g, 3, 4.1);
    oneCast(g, "inkwell");
    to(g, 0.45);
    assert.ok(first.ink?.infection);
    assert.ok(!close.ink?.infection);
    const tick = first.ink!.infection!.next;
    infect(first, g.time, first.ink!.infection!);
    assert.equal(first.ink!.infection!.next, tick);
    first.hp = 0;
    to(g, 0.49);
    assert.ok(close.ink?.infection);
    assert.equal(Boolean(far.ink?.infection), level >= 3);
  }
  const g = game("inkwell", 4);
  const a = enemy(g, 3);
  const b = enemy(g, -6);
  oneCast(g, "inkwell");
  to(g, 0.65);
  assert.ok(a.ink?.infection && b.ink?.infection);
  assert.equal(g.inkImpacts.length, 2);
});

test("el contagio de nivel 5 estalla una vez por enemigo y puede contagiar antes de la muerte", () => {
  const g = game("inkwell", 5);
  const host = enemy(g, 3, 0, 250);
  const nearby = enemy(g, 3, 3.2);
  oneCast(g, "inkwell");
  to(g, 0.45);
  host.hp = 51;
  to(g, 0.52);
  assert.ok(host.hp > 0 && host.ink?.exploded);
  assert.equal(nearby.hp, 1000 - inkStatus.infection.blastDamage);
  assert.ok(nearby.ink?.infection);
  const hp = nearby.hp;
  infect(host, g.time, host.ink!.infection!);
  to(g, 0.62);
  assert.equal(nearby.hp, hp);
});

test("Sello prefiere al enemigo con más vida, cambia de objetivo y Condena no se acumula", () => {
  const g = game("seal", 5);
  const near = enemy(g, 2, 0, 800);
  const far = enemy(g, 7, 0, 950);
  const cast = oneCast(g, "seal");
  assert.equal(cast.targetId, far.id);
  to(g, cast.starts + cast.events[0] - C.step);
  assert.equal(far.hp, 950);
  to(g, 0.6);
  assert.ok(far.hp < 950 && far.ink?.condemnedUntil);
  assert.equal(near.hp, 800);
  far.hp = 0;
  to(g, 0.66);
  assert.equal(cast.targetId, near.id);
  to(g, 1.18);
  assert.ok(near.ink?.condemnedUntil);
  approx(hurt(g, near, 10), 12);
  const after = near.hp;
  to(g, 4.4);
  assert.equal(near.hp, after);
  approx(hurt(g, near, 10), 10);
});

test("Tinta vital se desbloquea tarde, cura solo daño real y comparte un límite móvil", () => {
  const g = game("katana");
  const unlock = { time: vitalInk.minTime, level: vitalInk.minLevel };
  assert.equal(
    applyUpgrade(g.build, "vitalInk", { ...unlock, time: unlock.time - 1 }),
    false,
  );
  assert.equal(
    applyUpgrade(g.build, "vitalInk", { ...unlock, level: unlock.level - 1 }),
    false,
  );
  assert.equal(applyUpgrade(g.build, "vitalInk", unlock), true);
  g.player.hp = 40;
  const small = enemy(g, 3, 0, 5);
  const large = enemy(g, 3, 2);
  approx(hurt(g, small, 100), 5);
  approx(g.player.hp, 40.1);
  hurt(g, small, 100);
  approx(g.player.hp, 40.1);
  g.time = 0.9;
  hurt(g, large, 100);
  approx(g.player.hp, 42);
  g.time = 1.01;
  hurt(g, large, 100);
  approx(g.player.hp, 42.1);
  hurt(g, large, 30, "hit", false);
  approx(g.player.hp, 42.1);
  g.restart();
  assert.equal(g.build.passives.vitalInk, undefined);
});

test("los relojes de tinta se congelan al pausar y se limpian al reiniciar", () => {
  const g = game("inkwell", 5);
  const target = enemy(g, 3, 0, 200);
  oneCast(g, "inkwell");
  to(g, 0.42);
  const hp = target.hp;
  g.state = "paused";
  g.step(2, still);
  assert.equal(target.hp, hp);
  g.restart();
  assert.deepEqual(g.inkCasts, {});
  assert.deepEqual(g.inkImpacts, []);
  assert.deepEqual(g.infectionEvents, []);
  assert.deepEqual(g.inkLinks, []);
  assert.deepEqual(g.paint, []);
});

test("los pulsos de sangrado son iguales a 30, 60 y 144 FPS", () => {
  for (const fps of [30, 60, 144]) {
    const g = game("katana");
    g.build.weapons = {};
    const target = enemy(g, 8);
    addBleed(target, 0);
    const clock = new FixedClock();
    for (let i = 0; i < fps * 3; i++)
      clock.advance(1 / fps, () => g.step(C.step, still));
    assert.equal(target.hp, 985);
  }
});

test("Sello aumenta el radio en nivel 2, acelera en nivel 3 y estampa dos veces desde nivel 4", () => {
  for (let level = 1; level <= 5; level++) {
    const g = game("seal", level);
    const target = enemy(g, 5);
    to(g, C.step);
    const cast = g.inkCasts.seal!;
    const { radius, cooldown } = inkWeapons.seal.levels[level - 1];
    approx(g.inkReady.seal! - cast.starts, cooldown);
    g.inkReady.seal = 999;
    to(g, cast.starts + cast.events.at(-1)! + C.step);
    const stamps = level >= 4 ? 2 : 1;
    assert.equal(g.inkImpacts.length, stamps);
    assert.ok(g.inkImpacts.every((fx) => fx.radius === radius));
    approx(1000 - target.hp, cast.damage * (level === 5 ? 2.2 : stamps));
    assert.equal(Boolean(target.ink?.condemnedUntil), level === 5);
  }
});
