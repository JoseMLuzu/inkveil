# Validation log

## December 1, 2026

- Dependencies were installed from the local npm cache using the lockfile.
- `npm run typecheck` and `npm run build` passed. Vite reported a bundle over 500 kB uncompressed, including Three.js, and about 145 kB compressed.
- All 16 tests in the suite at the time passed.
- `npm run test:soak` reached victory after 28,801 fixed steps, about 480 seconds of game time. It used a fixed seed and artificial invulnerability, resolved upgrade choices, and defeated the boss. See [the soak run data](simulation-soak.json).
- `npm run preview:file` generated the standalone browser build.

The tests covered evolution requirements and slot reuse, inventory limits, unique and valid cards, fallback consumables, queued choices, duplicate-click protection, pause, normalized diagonal movement, equivalent movement at 30, 60, and 144 FPS, clock catch-up limits, empty flame, burst cost and cooldown, contact invulnerability, defeat, clean restart, weapon impacts, orbital cooldown per enemy, the cone and its evolved trail, consumed embers, boss patterns, victory, valid spawn locations, and XP conservation at the pickup cap.

The soak timings measure simulation CPU time and vary between runs. Browser frame times and full-load performance require separate measurement. During the initial checks, Vite could not bind to port 5173 and Safari automation was denied. WebGL, CSS, audio, and real browser interactions were outside those checks.

## Original model integration on December 1, 2026

The supplied `Ultima_Luz_Juego.glb` built successfully and the suite reached 18 passing tests. The additional tests verified that the GLB loaded with its hierarchy, geometry, and emissive materials, and that the original light faded with health and went out at zero.

The standalone export embedded the full GLB as a data URL and the Vite export included a hashed local copy. A local request to port 5174 retrieved all 716,356 bytes and matched the source. Safari automation was still unavailable. This check covers the original model integration, which preceded the current illustrated Pilgrim.

## Manual browser checklist

1. Open the Vite development URL or `dist/jugar.html`. Verify the first frame and start a run.
2. Try WASD, arrows, and diagonals. Check attack visibility, runner telegraphs, dodgeable shots, and recognizable enemies.
3. Level up and choose with the mouse and number keys. Verify that a rapid double-click selects one card and that queued choices keep the timer paused.
4. Spend the flame reserve. Verify that attacks and telegraphs stay visible and that embers restore flame while fragments give XP.
5. Try each base evolution at weapon level 5 and passive level 2. Check slot reuse, the effect, and visible requirements. Try a fusion with both weapons at level 5 and a manuscript.
6. Pause with Esc and switch away from the window. Verify explicit resume on return and that Esc keeps combat paused during card selection.
7. Lose, review the results, and restart several times. Check that entities and counters reset and movement stays at the same speed.
8. Survive eight minutes and defeat the boss. Verify the two boss patterns, dawn, victory, and restart.
9. Verify layout and resizing at 1920×1080, 1366×768, 2560×1440, 3440×1440, and 1024×640.
10. Toggle sound and reduced effects, try the system reduced-motion preference, and verify keyboard focus and HUD and card readability.
11. Use F3 and a browser profiler to measure median, p99, and worst frame times on a laptop. Repeat with reduced effects and a crowded arena.
