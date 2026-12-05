import { ticksFor } from './durations.ts';
import { invariantError } from './errors.ts';
import { createRandom, createSeededRandom, nextInt, type RandomSource } from './random.ts';
import { fillMeasureDurations } from './rhythmGenerator.ts';
import { validateMelodyGenerationConfig } from './validation.ts';
import type {
  MelodicEvent,
  Melody,
  MelodyGenerationConfig,
  Measure,
  MidiPitch,
  RhythmicCandidate,
} from './types.ts';

export type GenerateMelodyOptions = {
  /** Inject controlled randomness for unit tests. Overrides config.seed when provided. */
  random?: RandomSource;
};

function resolveRandom(
  config: MelodyGenerationConfig,
  options: GenerateMelodyOptions | undefined,
): RandomSource {
  if (options?.random !== undefined) {
    return options.random;
  }
  if (config.seed !== undefined) {
    return createSeededRandom(config.seed);
  }
  return createRandom();
}

function createEvent(
  candidate: RhythmicCandidate,
  availablePitches: readonly MidiPitch[],
  restProbability: number,
  random: RandomSource,
): MelodicEvent {
  const durationTicks = ticksFor(candidate.noteValue);
  // Ensure note value and ticks stay consistent even if candidate data is reused.
  if (durationTicks !== candidate.durationTicks) {
    throw invariantError(
      `Inconsistent duration for ${candidate.noteValue}: expected ${durationTicks}, got ${candidate.durationTicks}.`,
    );
  }

  const isRest = random.next() < restProbability;
  if (isRest) {
    return {
      kind: 'rest',
      durationTicks,
      noteValue: candidate.noteValue,
    };
  }

  const midi = availablePitches[nextInt(random, availablePitches.length)];
  if (midi === undefined) {
    throw invariantError('Available pitch collection unexpectedly empty during generation.');
  }

  return {
    kind: 'note',
    midi,
    durationTicks,
    noteValue: candidate.noteValue,
  };
}

/**
 * Generate a monophonic melody from a validated configuration.
 * Pitch selection is uniform among scale pitches in range.
 */
export function generateMelody(
  config: MelodyGenerationConfig,
  options?: GenerateMelodyOptions,
): Melody {
  const validated = validateMelodyGenerationConfig(config);
  const random = resolveRandom(config, options);

  const measures: Measure[] = [];
  for (let bar = 0; bar < validated.config.numberOfBars; bar += 1) {
    const durations = fillMeasureDurations(
      validated.candidates,
      validated.reachability,
      random,
    );

    const events = durations.map((candidate) =>
      createEvent(
        candidate,
        validated.availablePitches,
        validated.config.rhythm.restProbability,
        random,
      ),
    );

    measures.push({ events });
  }

  return {
    tempoBpm: validated.config.tempoBpm,
    timeSignature: {
      numerator: validated.config.timeSignature.numerator,
      denominator: validated.config.timeSignature.denominator,
    },
    key: {
      root: validated.config.root,
      scale: validated.config.scale,
    },
    measures,
  };
}

/** Total duration of a melody in ticks. */
export function melodyDurationTicks(melody: Melody): number {
  return melody.measures.reduce(
    (total, measure) =>
      total +
      measure.events.reduce((measureTotal, event) => measureTotal + event.durationTicks, 0),
    0,
  );
}

/** Sum of event durations in a single measure. */
export function measureDurationTicks(measure: Measure): number {
  return measure.events.reduce((total, event) => total + event.durationTicks, 0);
}
