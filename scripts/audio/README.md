# Inkveil sound sources

The game ships with the renders in `src/assets/audio/`. Building or playing it requires no audio tools, network service, third-party samples, soundfonts or Python interpreter. Both render scripts use deterministic synthesis.

## Rebuilding assets

From the repository root, using an isolated Python environment with NumPy, SciPy and SoundFile (including libsndfile MP3 support):

```sh
python3 -m venv /tmp/inkveil-audio
/tmp/inkveil-audio/bin/python -m pip install numpy scipy soundfile
/tmp/inkveil-audio/bin/python -B scripts/audio/score.py
/tmp/inkveil-audio/bin/python -B scripts/audio/effects.py
```

Pass track names to the first command that renders audio to rebuild a subset, e.g. `score.py cover boss-garden`. Track keys, eighth-note tempos, chord roots and melody lines live in `pieces` and the tables above it. The stereo room response wraps onto the start of each loop. The score uses a modal theme on felt piano, bowed strings and glass. The Archive adds plucked ostinatos, the Garden favors harp figures and the Theater brings the glass melody forward. The three boss variations add drums and short bow strokes.

Always regenerate `foley.wav` and `foley.json` together. The latter indexes the mono PCM bank by offset and duration in seconds. Each sound has silence after it. Use `npm test` to check boundaries, levels and simulation cues.

## Mixing

- `src/audio-settings.ts` defines the initial mix. Sound unlocks on a user gesture. The browser stores the mute flag and sliders independently from progress in `inkveil.audio.v1`.
- `src/score.ts` selects the current chapter and encounter, fades between loops and lowers music under finishers and dialogs.
- `src/special-audio.ts` maps fusion IDs to pairs of samples. Adjust pitch, delay, gain, pan and minimum repeat gaps there. The bank limits quiet effects to 12 simultaneous voices and total voices to 24.
- `src/audio.ts` routes the score and effects into a common compressor. It consumes simulation events by sequence number even when muted. No audio callback advances combat.
