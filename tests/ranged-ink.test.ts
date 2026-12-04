import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { C } from "../src/config";
import { spawnEnemy } from "../src/enemies";
import { Game } from "../src/model";
import { FixedClock } from "../src/loop";
import { power } from "../src/player";
import {
  applyUpgrade,
  availableCards,
  canEvolve,
  newBuild,
} from "../src/progression";
import { rangedInkWeapons as spec } from "../src/ranged-ink-config";
import art from "../src/assets/arco-disco.json";
import impactArt from "../src/assets/arco-disco-impactos.json";
import {
  rangedImpactFrame,
  rangedImpactTuning,
  type RangedImpact,
} from "../src/ranged-ink-impact";

const still = { x: 0, z: 0 };
function game(weapon: "bow" | "disc", level: number) {
  const g = new Game(() => 0.4);
  g.restart(weapon);
  g.build.weapons[weapon] = level;
  g.spawn = 999;
  return g;
}
function enemy(g: Game, x: number, z = 0) {
  spawnEnemy(g, 0);
  const e = g.enemies.at(-1)!;
  Object.assign(e, { x, z, speed: 0, hp: 1000, maxHp: 1000, timer: 999 });
  return e;
}
function to(g: Game, time: number, axis = still) {
  while (g.time + 1e-8 < time) g.step(C.step, axis);
}
function approx(a: number, b: number) {
  assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
}

test("arco y disco tienen cinco cartas válidas y respetan el espacio de armas", () => {
  for (const id of ["bow", "disc"] as const) {
    const b = newBuild("spark");
    for (let n = 0; n < 5; n++) {
      const card = availableCards(b, 100, 100, 100).find((c) => c.id === id);
      assert.equal(card?.level, `${n} → ${n + 1} / 5`);
      assert.match(
        card?.description ?? "",
        new RegExp(String(spec[id].levels[n].damage)),
      );
      assert.ok(applyUpgrade(b, id));
    }
    assert.equal(applyUpgrade(b, id), false);
    assert.equal(canEvolve(b, id), false);
    b.weapons.cone = 1;
    assert.ok(
      !availableCards(b, 100, 100, 100).some(
        (c) => c.id === (id === "bow" ? "disc" : "bow"),
      ),
    );
  }
});

test("los cinco discos conservan las dimensiones y el alfa del paquete", async () => {
  for (const item of art.disc) {
    const url = new URL(
      `../public/assets/weapons/arco-disco/${item.file.split("/").at(-1)}`,
      import.meta.url,
    );
    const image = await readFile(url);
    assert.deepEqual(
      [image.readUInt32BE(16), image.readUInt32BE(20), image[25]],
      [...item.size, 6],
    );
  }
});

test("arco niveles 1–3 prepara, limita impactos por flecha y después atraviesa más objetivos", () => {
  for (const level of [1, 2, 3]) {
    const g = game("bow", level);
    const line = [12, 8, 4, 6, 10].map((x) => enemy(g, x, -(x - 4) * 0.118));
    to(g, C.step);
    const multiplier = power(g.player.flame);
    approx(g.rangedInk.bowReady - g.time, spec.bow.levels[level - 1].period);
    to(g, 0.6);
    assert.equal(g.rangedInk.arrows.length, 0);
    assert.ok(line.every((e) => e.hp === 1000));
    to(g, 1.23);
    for (const e of line) {
      const expected =
        level === 3 || e.x <= 8
          ? spec.bow.levels[level - 1].damage * multiplier
          : 0;
      approx(1000 - e.hp, expected);
    }
  }
});

test("arco niveles 4–5 separa dos flechas y aplica un solo corte retrasado a la trayectoria compartida", () => {
  for (const level of [4, 5]) {
    const g = game("bow", level);
    const target = enemy(g, 4);
    to(g, C.step);
    const multiplier = power(g.player.flame);
    to(g, 0.8);
    approx(1000 - target.hp, 45 * multiplier);
    to(g, 1.37);
    approx(1000 - target.hp, 90 * multiplier);
    to(g, 1.78);
    approx(1000 - target.hp, (level === 5 ? 120 : 90) * multiplier);
    assert.equal(g.rangedInk.echoes.length, 0);
  }
});

test("disco niveles 1–3 golpea de ida, hasta dos veces en giro y una al volver", () => {
  for (const level of [1, 2, 3]) {
    const g = game("disc", level);
    enemy(g, 4);
    const target = enemy(g, 6.8);
    to(g, C.step);
    const disc = g.rangedInk.discs[0];
    const multiplier = power(g.player.flame);
    assert.equal(disc.radius, level === 1 ? 0.67 : 0.76);
    to(g, 1.98);
    assert.ok(disc.outboundHits.has(target.id));
    assert.ok(disc.returnHits.has(target.id));
    assert.equal(disc.spinHits.get(target.id)?.count ?? 0, level === 3 ? 2 : 0);
    approx(
      1000 - target.hp,
      spec.disc.levels[level - 1].damage * multiplier * (level === 3 ? 4 : 2),
    );
    assert.equal(g.rangedInk.discs.length, 0);
  }
});

test("disco niveles 4–5 separa registros y regresa al jugador en movimiento", () => {
  for (const level of [4, 5]) {
    const g = game("disc", level);
    const guide = enemy(g, 4);
    guide.radius = 1.25;
    enemy(g, 5.8, 1.4);
    enemy(g, 5.6, -1.4);
    enemy(g, 4.5, 1.3);
    enemy(g, 4.5, -1.3);
    to(g, C.step);
    const [a, b] = g.rangedInk.discs;
    assert.ok(a.to.z < 0 && b.to.z > 0);
    assert.notEqual(a.outboundHits, b.outboundHits);
    assert.notEqual(a.returnHits, b.returnHits);
    to(g, 1.25);
    assert.ok(a.outboundHits.has(guide.id) && b.outboundHits.has(guide.id));
    const returned = new Set<typeof a>();
    while (g.rangedInk.discs.length && g.time < 2.75) {
      const active = g.rangedInk.discs.slice();
      g.step(C.step, { x: 0, z: 0.55 });
      for (const d of active) {
        if (g.rangedInk.discs.includes(d)) continue;
        approx(d.x, g.player.x);
        approx(d.z, g.player.z);
        returned.add(d);
      }
    }
    assert.equal(g.rangedInk.discs.length, 0);
    assert.equal(returned.size, 2);
    for (const d of [a, b]) {
      assert.equal(d.waypoints.length, level === 5 ? 2 : 0);
      assert.equal(new Set(d.waypoints).size, d.waypoints.length);
    }
    const ready = g.rangedInk.discReady;
    assert.ok(ready > g.time);
    to(g, ready - 0.03);
    assert.equal(g.rangedInk.discs.length, 0);
  }
});

test("pausa, derrota y reinicio controlan proyectiles y cortes pendientes", () => {
  const g = game("bow", 5);
  g.build.weapons.disc = 5;
  enemy(g, 4);
  to(g, 0.86);
  assert.equal(g.rangedInk.arrows.length, 2);
  assert.equal(g.rangedInk.echoes.length, 1);
  const arrow = g.rangedInk.arrows[0];
  const x = arrow.x;
  g.state = "paused";
  g.step(C.step, { x: 1, z: 0 });
  assert.equal(arrow.x, x);
  g.state = "playing";
  g.player.hp = 0;
  g.step(C.step, still);
  assert.equal(g.state, "lost");
  for (const key of ["arrows", "echoes", "discs"] as const)
    assert.equal(g.rangedInk[key].length, 0);
  g.restart("disc");
  assert.equal(g.rangedInk.discReady, 0);
  assert.equal(g.rangedInk.bowReady, 0);
  assert.equal(g.rangedInk.discs.length, 0);
});

test("las armas a distancia resuelven el mismo daño a 30, 60 y 144 FPS", () => {
  function simulate(fps: number) {
    const g = game("bow", 5);
    g.build.weapons.disc = 5;
    const targets = [enemy(g, 4), enemy(g, 6, 0.5), enemy(g, 8, -0.75)];
    const clock = new FixedClock();
    for (let i = 0; i < fps * 3; i++)
      clock.advance(1 / fps, () => g.step(C.step, still));
    return targets.map(({ hp }) => hp);
  }
  const base = simulate(60);
  assert.ok(base.every((hp) => hp < 1000));
  assert.deepEqual(simulate(30), base);
  assert.deepEqual(simulate(144), base);
});

test("los atlas de impacto contienen seis celdas transparentes y se reproducen una sola vez", async () => {
  for (const name of ["arrow-hit", "disc-hit"]) {
    const png = await readFile(
      new URL(`../public/assets/vfx/${name}.png`, import.meta.url),
    );
    const [width, height] = impactArt.frameSize;
    assert.deepEqual(
      [png.readUInt32BE(16), png.readUInt32BE(20), png[25]],
      [impactArt.columns * width, impactArt.rows * height, 6],
    );
  }
  assert.equal(impactArt.arrowPivots.length, 6);
  assert.deepEqual(
    [-0.001, 0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.299, 0.3, 0.6].map(
      rangedImpactFrame,
    ),
    [undefined, 0, 1, 2, 3, 4, 5, 5, undefined, undefined],
  );
});

test("las flechas y el corte emiten un efecto por golpe real, con posición fija durante la pausa", () => {
  const g = game("bow", 5);
  const target = enemy(g, 4);
  enemy(g, 4, 3);
  const seen = new Set<RangedImpact>();
  let first: RangedImpact | undefined;
  while (g.time < 1.74) {
    g.step(C.step, still);
    for (const hit of g.rangedInk.impacts) seen.add(hit);
    if (!first && g.rangedInk.impacts.length) {
      first = g.rangedInk.impacts[0];
      assert.equal(first.kind, "arrow");
      approx(first.angle, g.rangedInk.arrows[0].angle);
      target.z = 0.045;
      g.state = "paused";
      g.step(C.step, still);
      assert.equal(first.z, 0);
      assert.equal(g.rangedInk.impacts.length, 1);
      assert.equal(g.time, first.at);
      g.state = "playing";
    }
  }
  assert.deepEqual(
    [...seen].map(({ kind }) => kind),
    ["arrow", "arrow", "cut"],
  );
  assert.ok([...seen].every(({ x }) => x === target.x));
  assert.ok(first && !g.rangedInk.impacts.includes(first));
  g.restart("disc");
  assert.equal(g.rangedInk.impacts.length, 0);
});

test("el disco emite cuatro tajos al mismo enemigo entre ida, giro y regreso", () => {
  const g = game("disc", 3);
  enemy(g, 4);
  const target = enemy(g, 6.8);
  const seen = new Set<RangedImpact>();
  while (g.time < 1.98) {
    g.step(C.step, still);
    for (const hit of g.rangedInk.impacts)
      if (hit.x === target.x) seen.add(hit);
  }
  const hits = [...seen];
  assert.equal(hits.length, 4);
  assert.ok(
    hits.every((hit) => hit.kind === "disc" && Number.isFinite(hit.angle)),
  );
  assert.ok(Math.cos(hits[0].angle) > 0.99);
  assert.ok(Math.cos(hits[3].angle) < -0.99);
  assert.ok(hits[2].at - hits[1].at >= spec.disc.spinInterval - C.step);
});

test("el presupuesto de impactos se mantiene con hordas sin recortar el daño", () => {
  const g = game("bow", 3);
  const targets = Array.from({ length: 65 }, () => enemy(g, 4));
  to(g, 0.84);
  assert.ok(targets.every((e) => e.hp < 1000));
  assert.equal(g.rangedInk.impacts.length, rangedImpactTuning.capacity);
  to(g, 1.16);
  assert.equal(g.rangedInk.impacts.length, 0);
});
