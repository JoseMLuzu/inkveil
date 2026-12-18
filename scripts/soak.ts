import { Game } from "../src/model";
import { C, dist } from "../src/config";
let seed = 142;
const rng = () => {
  seed ^= seed << 13;
  seed ^= seed >>> 17;
  seed ^= seed << 5;
  return (seed >>> 0) / 4294967296;
};
const g = new Game(rng);
const character = process.argv.includes("--el-cartografo") ? "el_cartografo"
  : process.argv.includes("--la-cronista") ? "la_cronista"
  : process.argv.includes("--el-borrado") ? "el_borrado" : "peregrino";
const scenario = process.argv.includes("--theater") ? "teatro_marionetas"
  : process.argv.includes("--garden") ? "jardin_de_tinta" : "archivo_olvidado";
g.restart(undefined, character, scenario);
let maxEnemies = 0,
  maxShots = 0,
  maxPickups = 0,
  steps = 0,
  choices = 0;
const samples: number[] = [];
const ultimates: number[] = [];
const started = performance.now();
// This soak test forces invulnerability to exercise the full run.
// Balance, playability, and rendered frame rates require browser playtesting.
while (steps < 60000 && g.state !== "won" && g.state !== "lost") {
  if (g.state === "cards") {
    const priorities = [
      g.character.starter,
      "katana",
      "pistols",
      "relic:2",
      "relic:3",
      "bow",
      "relic:4",
      "relic:5",
      "heal",
      "growth",
      "growth2",
    ];
    let best = 0,
      rank = 999;
    g.cards.forEach((c, i) => {
      const r = priorities.indexOf(c.id);
      if (r >= 0 && r < rank) {
        rank = r;
        best = i;
      }
    });
    g.choose(best, g.choiceToken);
    choices++;
    continue;
  }
  if (g.state === "fusion") {
    g.choose(0, g.choiceToken);
    continue;
  }
  if (g.state === "fusion-reveal") {
    g.finishFusion();
    continue;
  }
  g.player.invincible = 2;
  const p = g.player;
  let target = g.pickups.reduce<(typeof g.pickups)[number] | undefined>(
    (a, b) => (!a || dist(p, b) < dist(p, a) ? b : a),
    undefined,
  );
  let x = 0,
    z = 0;
  if (target) {
    const d = dist(p, target) || 1;
    x = (target.x - p.x) / d;
    z = (target.z - p.z) / d;
  } else {
    x = Math.cos(g.time * 0.3);
    z = Math.sin(g.time * 0.3);
  }
  const ultimate = g.character.special.type === "ultimate";
  if (g.canBurst()) {
    const enemy = g.enemies.find((e) => dist(e, p) < (ultimate ? 3 : 4));
    if (enemy && g.burst({ x: enemy.x - p.x, z: enemy.z - p.z }) && ultimate)
      ultimates.push(Math.round(g.time));
  }
  const before = performance.now();
  g.step(C.step, { x, z });
  samples.push(performance.now() - before);
  maxEnemies = Math.max(maxEnemies, g.enemies.length);
  maxShots = Math.max(maxShots, g.shots.length);
  maxPickups = Math.max(maxPickups, g.pickups.length);
  steps++;
}
samples.sort((a, b) => a - b);
console.log(
  JSON.stringify(
    {
      purpose: "SIMULATION ONLY — forced invulnerability",
      character,
      scenario: g.scenarioId,
      state: g.state,
      time: g.time,
      kills: g.kills,
      seals: g.legacy.balance,
      level: g.level,
      choices,
      ultimates,
      steps,
      bossSpawned: g.bossSpawned,
      bossDead: g.bossDead,
      fusions: g.build.fusions ?? [],
      relics: g.build.relics ?? {},
      peaks: { enemies: maxEnemies, shots: maxShots, pickups: maxPickups },
      simulationStepMs: {
        median: samples[Math.floor(samples.length * 0.5)],
        p99: samples[Math.floor(samples.length * 0.99)],
        max: samples.at(-1),
      },
      wallMs: performance.now() - started,
    },
    null,
    2,
  ),
);
if (g.state !== "won" || g.time < C.duration || !g.bossDead)
  process.exitCode = 1;
