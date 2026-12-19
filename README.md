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
npm run test:soak -- --el-borrado
npm run test:soak -- --la-cronista
npm run build
```

Serve `dist/` with any static file server. To generate a standalone copy you can open directly in a browser with WebGL, run `npm run preview:file` and open `dist/jugar.html`. Regenerate it after running a separate production build, which clears `dist/`.

## Play

Select **Abrir historia**, choose **El Archivo Olvidado**, then select **El Peregrino**, **El Borrado**, or **La Cronista**. **Archivo** includes the bestiary, weapon reference, and fusion recipes. **Opciones** controls sound, visual effects, and the aura.

The **El Borrado** entry in **Personajes** includes an animated preview. Focus the preview and use WASD or the arrow keys to see its idle and walk cycles in all four directions. The preview and the playable character share the supplied foot-anchored atlases.

**Opciones → Diagnóstico → Arma para probar** starts a practice run with a fusion or a level-five ink weapon. Pick **Partida normal** to start normally. The results screen lets you restart and change the setup during a practice run.

| Control | Action |
| --- | --- |
| WASD or arrows | Move at the same speed across axes and diagonals. Attacks are automatic. |
| Space | Cast the active character’s special. Aim **Tachadura absoluta** with the cursor or use your last direction of movement. |
| Shift | Dash. |
| Standard controller | Left stick to move, right stick to aim, bottom face button to dash, left face button to cast. |
| Esc | Pause or resume. Leaving the window also pauses the game. |
| Mouse, arrows and Enter, or 1, 2, 3 | Choose an upgrade. Combat and the run clock pause until all queued choices are resolved. |
| F | Reopen an available fusion after deferring it. |
| F3 | Toggle the FPS and entity counter overlay. |

Survive eight minutes and defeat the boss, currently configured to appear at one minute for playtesting. If the boss is alive at dawn, the fight continues. The run ends in defeat when health reaches zero.

**Sellos de tinta** are collected during play and banked once on victory or defeat. Victory awards 50 additional seals. Practice and abandoned runs pay nothing. Open **Mejoras** on the results screen or title screen to purchase permanent health, weapon damage, movement speed, pickup radius, attack speed, critical chance, range, status duration, Pilgrim knockback and healing per 20 kills for the whole roster. Each has five ranks. Costs and bonuses live in `src/legacy.ts`. The next run applies owned ranks to a fresh character before card bonuses.

The game saves the balance and ranks to `inkveil.legacy.v1` in browser local storage. Different origins, profiles and standalone file URLs can have separate saves. If storage fails the shop shows a session-only warning. Clearing site data removes the save.

Story fragments award experience. The three fragment designs represent values under 10 XP, from 10 to 39 XP, and 40 XP or higher.

## Sound

The first click, tap or key press unlocks audio. Use the speaker on the cover to listen before selecting a menu item. **Opciones → Sonido** and the pause settings have independent music and effect sliders. **Archivo → Armas** plays the weapon sound when you replay an attack. The game saves audio preferences locally.

The [audio source guide](scripts/audio/README.md) covers the seven original music loops, effects bank and mixer.

## Characters and specials

- **El Peregrino** starts with 100 health and Katana de tinta. **Página en blanco** has a 7-second cooldown. The wave hits once, erases hostile shots, and pushes surviving enemies. The boss resists the push.
- **El Borrado** starts with 75 health and Disco de tinta, and moves at 110% of the base speed. **Tachadura absoluta** makes three swept zigzag passes, dealing 38 base damage per pass. He can move normally again after 1.00 s. At 1.30 s the traces deal 114 base damage once per enemy and apply a three-second bleed.
- **La Cronista** starts with 90 health, the base movement speed, and Brocha del autor at level 1. **Última palabra** places a fixed manuscript. It slows enemies while she writes three 27-damage lines. The final 135-damage ink drop lands at 2.45 s, pushes surviving non-boss enemies, and ends the slow. Enemy projectiles move freely through the field.
- Ultimates start with 30/100 charge and spend a full meter. Ordinary kills grant charge with a lower yield as hordes grow. Kills credited to an ultimate, including its bleed, still drop loot but do not charge another ultimate. Wide stroke expands the two areas, and concentrated ink scales ultimate damage. Damage references, charge, and camera shake live in `src/character-config.ts`.
- The shared normal dash covers up to 3 arena units in 0.17 seconds and recharges in 1.4 seconds. It grants no invulnerability. Both dashes stop at arena walls or book stacks. Character and ability balance live in `src/character-config.ts`.
- Disco de tinta uses the same balance for both characters. Level 1 deals 24 base damage once outbound and once returning, with a nominal two-second base cycle and one active disc. Recovery varies with the return path and attack-speed upgrades. The initial balance remains in `src/ranged-ink-config.ts`.
- The illustrated specials use separate body and ground atlases. The casting art is drawn in three-quarter view and mirrored as needed. Movement still uses four directions. Incompleto reuses the last visible movement pose. The ultimates reuse the illustrated casting and ink atlases. The giant quill reuses the intro illustration. Writing, splash crowns, drops, and parchment strips are procedural layers. Each special has synthesized cues from the simulation clock.

## Weapons, upgrades, and fusions

A loadout has three weapon slots and four relic slots. Weapons have five levels and base relics have three. Cards show the next level and its effect. Once eligible upgrades are exhausted, cards offer consumables.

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

**El Relicario** replaces passive cards. Browse the 12 base relics, compare ranks and follow recipes to six legendary relics under **Archivo → Relicario**. For playtesting, two compatible items can fuse for free from rank I. The playtest reserves one level-up choice for a missing partner when possible and marks it **Completa fusión**. Set `relicFusionRank` in `src/relics.ts` back to 3 to restore the original requirement. Confirm the card to consume both components or press Escape and return with F. A legendary takes one slot, replaces its ingredients for the run and blocks reacquiring them. The cap is two legendaries. Neither seals nor weapon manuscripts are consumed.

The supplied catalog in `src/assets/relics.json` defines ranks, descriptions, recipe IDs and art paths. The IDs are zero-based array indices. Inventory rules live in `src/relics.ts`, simulation timers and secondary effects in `src/relic-combat.ts`, and in-game visuals in `src/relic-view.ts`. The archive loops the supplied preview sheets. In combat, decoys and doubles use the current character texture, threads follow real targets and healing travels from the defeated enemy. Repetition rolls once per cast (once per rotation on first contact for the sickle). Copies, damage over time, reflections and links cannot trigger further links or copies. Seal bonuses apply at collection and to the victory award, with rounding at settlement. Execution rewards are flat.

**Fusions** require both weapons in a recipe at level five and a **Manuscrito de fusión**. An elite **Recorte** or **Espantapájaros** drops a manuscript when none is held or on the ground. Choosing a recipe combines both weapons into one and frees an inventory slot. The ritual raises both weapons above the Pilgrim, dissolves them in ink, reveals the fused weapon, and previews its attack. The debut attack triggers when combat resumes, even if the arena is empty. Find all eight recipes in **Archivo**.

## Garden encounters

The second chapter uses six species from the supplied Garden pack. See **Archivo → Enemigos → II · Jardín** to preview their attacks. Body sheets use eight 320px poses. The preview FX sheets use fixed coordinates, so gameplay draws warnings, thorn shots, trails, and hatchlings in arena coordinates instead. The Scarecrow fills the elite manuscript role. The bud and dormant Scarecrow spawn closer than mobile enemies so the player can interact with them.

Tune stats and introduction times in `src/assets/garden-enemies.json`, and spawn weights, ranges, and trail behavior in `src/garden-config.ts`. The Flower encounter suspends waves while the boss is alive. With the temporary 60-second boss test, defeat the Flower to see subsequent waves. Introductions are eligibility times, not guaranteed spawns.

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
