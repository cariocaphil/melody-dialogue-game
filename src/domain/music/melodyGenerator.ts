import { ticksFor } from './durations.ts';
import { invariantError } from './errors.ts';
import { createRandom, createSeededRandom, nextInt, type RandomSource } from './random.ts';
import { fillMeasureDurations } from './rhythmGenerator.ts';
import { prepareMelodyGeneration } from './validation.ts';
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
 * Generate a monophonic melody from a prepared configuration.
 * Pitch selection is uniform among scale pitches in range.
 */
export function generateMelody(
  config: MelodyGenerationConfig,
  options?: GenerateMelodyOptions,
): Melody {
  const prepared = prepareMelodyGeneration(config);
  const random = resolveRandom(prepared.config, options);

  const measures: Measure[] = [];
  for (let bar = 0; bar < prepared.config.numberOfBars; bar += 1) {
    const durations = fillMeasureDurations(
      prepared.candidates,
      prepared.reachability,
      random,
    );

    const events = durations.map((candidate) =>
      createEvent(
        candidate,
        prepared.availablePitches,
        prepared.config.rhythm.restProbability,
        random,
      ),
    );

    measures.push({ events });
  }

  return {
    tempoBpm: prepared.config.tempoBpm,
    timeSignature: {
      numerator: prepared.config.timeSignature.numerator,
      denominator: prepared.config.timeSignature.denominator,
    },
    key: {
      root: prepared.config.root,
      scale: prepared.config.scale,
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
