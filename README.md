# Melodic Dialogue

Melodic Dialogue is an interactive educational music game in which the computer generates an aleatoric melodic phrase and the player will eventually compose its continuation. Today you can generate a configurable melody, inspect it as a sequence of note and rest tiles, and play it back in the browser. Player composition, staff notation, and turn-based dialogue gameplay are still ahead.

## Technology Stack

- **React** & **TypeScript** (strict mode)
- **Vite** for development and production bundling
- **pnpm** as the package manager
- **Tone.js** for browser-based audio synthesis and Transport scheduling
- **i18next** & **react-i18next** for internationalization
- **Oxlint** for linting
- **Vitest**, **React Testing Library**, and **happy-dom** for testing
- **Plain CSS** with custom properties, light/dark mode, and reduced-motion support

## Local Setup

Ensure you have [Node.js](https://nodejs.org/) and [pnpm](https://pnpm.io/) installed, then install dependencies:

```bash
pnpm install
```

## Development Commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the local Vite development server |
| `pnpm build` | Type-check and build the production bundle |
| `pnpm preview` | Preview the production build locally |
| `pnpm lint` | Run Oxlint across the project |
| `pnpm type-check` | Run TypeScript type checking without emitting files |
| `pnpm test` | Run the Vitest test suite once |
| `pnpm test:watch` | Run Vitest in watch mode |
| `pnpm test:coverage` | Run the test suite with V8 coverage reporting |

## Internationalization

UI copy is managed with `i18next` and `react-i18next`. Initialization lives in `src/i18n/index.ts`, and English resources are in `src/i18n/locales/en/translation.json` (including the `playback.*` strings for the home-page controls). English is the default and fallback language. There is no language selector or automatic detection yet.

To add another language:

1. Create `src/i18n/locales/<code>/translation.json` (copy the English file and translate the values).
2. Import the new resource in `src/i18n/index.ts` and register it under `resources`.
3. Set `lng` to the new language code when you introduce language switching.

## Musical Domain

Framework-independent melody generation lives under `src/domain/music/`. It has no React, browser, or audio dependencies. Pure functions model pitches, scales, durations, validation, and aleatory generation.

### Architecture

| Module | Responsibility |
| --- | --- |
| `types.ts` | Domain types (notes, rests, measures, configs) |
| `constants.ts` | Tick table, MIDI bounds, configuration limits |
| `durations.ts` | Duration helpers, weight defaults, candidate expansion |
| `scales.ts` / `pitches.ts` | Scale intervals and MIDI pitch filtering |
| `timeSignatures.ts` | Measure capacity from numerator/denominator |
| `random.ts` / `weightedRandom.ts` | Seeded RNG and weighted selection |
| `rhythmGenerator.ts` | Exact measure filling with shared reachability DP |
| `validation.ts` | `prepareMelodyGeneration` — validate config, snapshot it, and build shared generation state |
| `melodyGenerator.ts` | End-to-end melody generation |
| `demoConfig.ts` | Default `MelodyGenerationConfig` used by the home-page Generate control |
| `errors.ts` | Typed `MusicDomainError` |

Invalid configuration and internal invariant failures both throw `MusicDomainError`. Config issues use specific codes (for example `INVALID_TEMPO`); broken helper preconditions and unreachable internal states use `INTERNAL_INVARIANT`. Catching `MusicDomainError` covers the full domain error surface.

### Supported parameters

- Bars (1–64), tempo (1–400 BPM), optional seed (`0`–`2³²−1`)
- Time signatures with denominators `1 | 2 | 4 | 8 | 16` (including 2/4, 3/4, 4/4, 5/4, 6/8, 7/8, 9/8, 12/8)
- All 12 chromatic roots; scales: `major`, `naturalMinor`
- MIDI pitch range within `[0, 127]`
- Allowed undotted note values, optional dotted variants, relative rhythmic weights
- Rest probability in `[0, 1]` (top-level; applied after duration selection)

### Duration representation

Durations use integer ticks with **480 ticks per quarter note**:

| Note value | Ticks |
| --- | ---: |
| Whole | 1920 |
| Half | 960 |
| Quarter | 480 |
| Eighth | 240 |
| Sixteenth | 120 |
| Dotted whole | 2880 |
| Dotted half | 1440 |
| Dotted quarter | 720 |
| Dotted eighth | 360 |
| Dotted sixteenth | 180 |

Generated events always store a `noteValue` and a matching `durationTicks` from this table.

### Weighted rhythmic generation

1. Deduplicate `allowedNoteValues` (duplicates do not affect probabilities).
2. Resolve weights: **unspecified weights default to `1`**; **zero disables** a value; negative or non-finite weights are rejected.
3. When `allowDottedNotes` is true, each dotted variant inherits the weight of its undotted counterpart.
4. Build a reachability table once for the measure capacity and reuse it for every bar.
5. At each step, select only candidates that leave a fillable remainder; never invent disallowed values.

Weights are **relative probabilities among feasible candidates at each step**, not guaranteed percentages across the finished melody.

### Deterministic generation

Pass an integer `seed` in `[0, 4294967295]` for reproducible output. The same configuration and seed always yield the same melody. Omit the seed for non-deterministic generation. Unit tests may inject a custom `RandomSource`.

### Example configuration

```typescript
import { generateMelody } from './src/domain/music/melodyGenerator.ts';

const melody = generateMelody({
  numberOfBars: 6,
  timeSignature: { numerator: 4, denominator: 4 },
  root: 'C',
  scale: 'major',
  pitchRange: { min: 60, max: 84 },
  tempoBpm: 100,
  restProbability: 0.1,
  rhythm: {
    allowedNoteValues: ['whole', 'half', 'quarter', 'eighth', 'sixteenth'],
    allowDottedNotes: true,
    weights: {
      whole: 5,
      half: 15,
      quarter: 35,
      eighth: 30,
      sixteenth: 15,
    },
  },
  seed: 42,
});
```

The home page uses the same parameters via `DEFAULT_DEMO_MELODY_CONFIG` in `demoConfig.ts`, without a fixed seed so each Generate produces a new melody.

## Audio Playback

Browser playback lives under `src/audio/` (plus the React hook under `src/hooks/`) and is deliberately separate from the musical domain. Tone.js is used only in the audio player layer.

| Module | Responsibility |
| --- | --- |
| `src/audio/types.ts` | Playback status and player callback types |
| `src/audio/timing.ts` | Tick ↔ seconds conversion using `TICKS_PER_QUARTER` and quarter-note BPM |
| `src/audio/pitch.ts` | MIDI → frequency (Hz) and scientific note names |
| `src/audio/MelodyPlayer.ts` | Tone.js `Synth` + Transport scheduling, stop/dispose, session guards, scheduled-callback `onError` |
| `src/hooks/useMelodyPlayback.ts` | React lifecycle, status, active-event highlighting; Play and Replay share one restart callback |

### Ticks, tempo, and scheduling

Domain events store duration in ticks (`TICKS_PER_QUARTER = 480`). Playback converts to wall-clock seconds with:

\[
\text{seconds} = \frac{\text{ticks}}{480} \times \frac{60}{\text{tempoBpm}}
\]

`MelodyPlayer` schedules those times on Tone’s Transport (not JavaScript timers). Visual highlighting and completion callbacks are synchronized to audible time with `Tone.Draw`.

### Transport ownership

The app uses a **single** `MelodyPlayer` against the shared Tone Transport. The player tracks only the Transport event IDs it creates and clears them with `transport.clear(id)`. It does not call global `transport.cancel()`, so unrelated Transport subscribers would not be wiped—callers must still keep a single active player.

### Stopping and look-ahead

Tone’s Transport invokes scheduled callbacks slightly before the audible time (look-ahead). By then `triggerAttackRelease` may already have queued Web Audio envelope events that clearing Transport IDs cannot undo. On Stop (and when starting a new session), `MelodyPlayer` **disposes** the current `Synth` so those events cannot keep sounding, then creates a fresh synth on the next Play.

Failures inside Transport or Draw callbacks abort the active session and surface through `onError` (with the same session guards used for stop / overlapping play).

### Browser autoplay restrictions

Browsers require a user gesture before starting the audio context. The first Play / Replay click calls `Tone.start()`. Without that gesture, initialization fails and the UI shows an accessible error.

### Manual verification

1. Run `pnpm dev` and open the local URL.
2. Click **Generate melody** — note tiles and tempo appear.
3. Click **Play** — sound starts; the current event is highlighted.
4. Click **Stop** — audio silences and highlighting clears.
5. Click **Replay** — same operation as Play: restarts the currently displayed melody (separate button for UI affordance).
6. Click **Generate melody** while idle or after play — the previous melody is replaced; Replay must not revive the old one.
7. Confirm that Play before any click still works after a gesture (autoplay policy).

## Current limitations

- No professional staff notation, generation configuration UI, or player composition yet
- No musical dialogue / turn-based game loop (the Start Game control remains disabled)
- Pitch selection is uniform (no contour or interval constraints yet)
- No tuplets, swing, ties across bar lines, polyphony, instrument selection, or mid-melody meter changes
- Playback is monophonic with a fixed simple synthesizer (no samples)
