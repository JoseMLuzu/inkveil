# Inkveil

Inkveil is an original browser survivors-like about a small guardian in a vanishing archive. It runs on Vite, TypeScript, and Three.js with illustrated sprites, procedural scenery, and synthesized sound. Play is entirely local.

## Run locally

Requires Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

Open the address printed by Vite, usually http://127.0.0.1:5173.

```sh
npm run typecheck
npm test
npm run test:soak
npm run build
```

Serve `dist/` with any static file server. To generate a standalone copy you can open directly in a browser with WebGL, run `npm run preview:file` and open `dist/jugar.html`. Regenerate it after running a separate production build, which clears `dist/`.

## Play

Select **Abrir historia**, choose **El Archivo Olvidado**, then select **El Peregrino**. **Archivo** includes the bestiary, weapon reference, and fusion recipes. **Opciones** controls sound, visual effects, and the aura.

**Opciones → Diagnóstico → Arma para probar** starts a practice run with a fusion or a level-five ink weapon. Pick **Partida normal** to start normally. The results screen lets you restart and change the setup during a practice run.

| Control | Action |
| --- | --- |
| WASD or arrows | Move at the same speed across axes and diagonals. Attacks are automatic. |
| Space | Cast **Página en blanco** for 28 ink. The expanding wave hits once, erases hostile shots, and pushes surviving enemies. The boss resists the push. Cooldown is 7 seconds. |
| Esc | Pause or resume. Leaving the window also pauses the game. |
| Mouse, arrows and Enter, or 1, 2, 3 | Choose an upgrade. Combat and the run clock pause until all queued choices are resolved. |
| F | Reopen an available fusion after deferring it. |
| F3 | Toggle the FPS and entity counter overlay. |

Survive eight minutes and defeat the boss, which appears at seven minutes. If the boss is alive at dawn, the fight continues. The run ends in defeat when health reaches zero.

The flame reserve powers attacks, visibility, and enemy attraction. Embers restore it. At low flame, the reserve recovers slowly and attacks remain available. Story fragments award experience. The three fragment designs represent values under 10 XP, from 10 to 39 XP, and 40 XP or higher.

## Weapons, upgrades, and fusions

A loadout has three weapon slots and four passive slots. Weapons have five levels and most passives have three. Cards show the next level and its effect. Once eligible upgrades are exhausted, cards offer consumables.

The Pilgrim starts normal runs with the Katana de tinta. Chispa, Brasas orbitales, Llamarada, and their evolutions are temporarily out of the playable roster.

| Ink weapon | Progression |
| --- | --- |
| Katana de tinta | One to five slashes with stackable bleed. Higher levels widen the arc, shorten recovery, and give the fifth-level finisher an ink detonation. |
| Pistolas duales | Alternating shots become simultaneous fire and then two-round bursts. At level five, each round can bounce twice, retaining 70% of its previous damage per bounce. |
| Brocha del autor | Paints strips that slow and deal periodic damage. Higher levels widen the strips, extend their duration, paint an X, and raise the slow to 35%. Overlapping strips share one damage pulse per target. |
| Tintero | Infects enemies and spreads on death. Higher levels strengthen the damage, spread farther, target a second group, and trigger an early burst once per affected enemy. |
| Sello de sentencia | Marks the enemy with the most health in range and slams down. Higher levels widen the impact, shorten recovery, add a second slam, and apply Condena for three seconds, increasing weapon damage taken by 20%. |
| Kusarigama de tinta | An orbiting blade gains speed and range, then adds a second blade opposite the first. At level five the chains also deal contact damage. |
| Arco de calígrafo | Charged arrows pierce enemies. Later levels add a wider shot, a second arrow, and a delayed cut. |
| Disco de tinta | Damages targets outbound and on return. Later levels enlarge the disc, add a damaging spin, launch a second disc, and redirect the return through other enemies. |

| Passive | Total bonus by level |
| --- | --- |
| Atracción | +20% / +40% / +60% pickup radius for XP and ink |
| Velocidad de ataque | 8% / 16% / 24% shorter attack intervals, or equivalent faster kusarigama rotation |
| Trazo amplio | +10% / +20% / +30% to compatible hit dimensions |
| Vitalidad | +20 / +40 / +60 max health and +20 current health per upgrade |
| Tinta vital | 1 HP per 20 kills from any player attack or effect, starting after acquisition |
| Tinta concentrada | +8% / +16% / +24% weapon and weapon-effect damage |
| Paso ligero | +5% / +10% / +15% movement speed |
| Tinta persistente | +10% / +20% / +30% duration for compatible statuses and paint |
| Impacto pesado | +15% / +30% / +45% knockback for Página en blanco |
| Trazo certero | 5% / 10% / 15% chance of ×1.5 damage from a direct impact |

Tinta persistente and Trazo certero are offered when the loadout supports their effects. Impacto pesado uses Página en blanco, the Pilgrim's equipped special. The initial passive balance is in `src/passive-config.ts`. Illustrated icons from the supplied pack are in `public/assets/passives/`.

**Fusions** require both weapons in a recipe at level five and a **Manuscrito de fusión**. An elite **Recorte** drops a manuscript when none is held or on the ground. Choosing a recipe combines both weapons into one and frees an inventory slot. The ritual raises both weapons above the Pilgrim, dissolves them in ink, reveals the fused weapon, and previews its attack. The debut attack triggers when combat resumes, even if the arena is empty. Find all eight recipes in **Archivo**.

## Arena and art

**El Archivo Olvidado** is a torn parchment sheet. Approach the open book, broken seal, or spilled inkwell to uncover brief phrases. The book piles use collision footprints aligned with their illustration. The paper darkens as the run progresses, lettering lifts before the final encounter, and a brushstroke crosses the arena as the boss arrives.

Borrón telegraphs a close hit, Tachón charges and applies bleed, Errata fires a visible projectile, Devorador lobs ink that leaves a pool, and Recorte prepares a heavy area attack. Recorte joins the waves from 1:45. The final boss alternates radial rings and aimed fans.

The first run opens with the illustrated quill prologue, which can be skipped. Reduced-motion preferences bypass the prologue. The Pilgrim sprite uses front, side, and back poses, with the side pose mirrored for the opposite direction. The walk cycle follows distance and keeps the last facing at rest. The earlier GLB is retained as a reference asset.

Character, enemy, and weapon sheets live in `public/assets/`. The standalone export includes the local art. Three.js is distributed under MIT, with its notice in `public/THIRD_PARTY_NOTICES.txt`.

## Code and balance

| Files | Responsibility |
| --- | --- |
| `src/main.ts`, `src/loop.ts`, `src/input.ts` | Browser entry point, one animation frame loop, 60 Hz fixed simulation, and keyboard and focus handling |
| `src/model.ts`, `src/player.ts` | Run state, restart, player resources, and experience |
| `src/enemies.ts`, `src/enemy-attacks.ts` | Spawning, telegraphs, and enemy attack timing |
| `src/combat.ts`, `src/grid.ts` | Projectiles, damage, and spatial queries |
| `src/progression.ts` | Upgrade choices, inventory limits, and fusion requirements |
| `src/ink-combat.ts`, `src/ink-status.ts`, `src/kusarigama.ts`, `src/vital-ink.ts` | Ink attacks, damage statuses, swept orbital contacts, and the shared healing budget |
| `src/config.ts`, `src/ink-config.ts`, `src/ranged-ink-config.ts`, `src/fusion-config.ts` | Initial balance, attack timing, ranges, and fusion recipes |
| `src/render.ts`, `src/render-motion.ts`, `src/ink-render.ts` | Three.js rendering, interpolation, and illustrated attack effects |
| `src/archive-layout.ts`, `src/archive-depth.ts`, `src/archive-stage.ts` | Arena layout, illustrated depth, and timed changes |
| `src/book-menu.ts`, `src/ui.ts`, `src/style.css`, `src/audio.ts` | Menu, HUD, upgrade cards, and Web Audio |

The simulation reuses enemy and projectile objects and caps active entities. Rendering uses instancing for repeated objects, caps pixel density, and avoids dynamic shadows. Reduced effects lower visual load. The fixed-step clock limits catch-up to six simulation steps.

The `checkpoints/etapa-{1,2,3}.tar.gz` archives contain early builds. Extract them into a separate directory when comparing milestones.

## Validation

See [the validation log](docs/VALIDATION.md) for the first simulation runs, browser limitations, and the manual checklist. The soak test runs a full session with artificial invulnerability. Its timings measure simulation CPU time. Browser frame rates, real play balance, and visuals require a separate playtest.

## OpenGame Game Jam

The public rules review was recorded on December 1, 2026. It covered the desktop web export, keyboard and mouse controls, and asset licensing. The recorded deadline was December 18, 2026 at 11:59 p.m. PT. Verify eligibility and current requirements before submitting.

- [Jam page](https://opengame.io/jam)
- [Rules](https://opengame.io/rules)
- [Export limits](https://docs.opengame.io/reference/limits)

The [agent documentation](https://opengame.io/for-agents.md) and [documentation index](https://docs.opengame.io/llms.txt) were unreachable during that review.
