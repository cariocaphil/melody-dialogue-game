import {
  MAX_NUMBER_OF_BARS,
  MAX_SEED,
  MAX_TEMPO_BPM,
  MAX_TIME_SIGNATURE_NUMERATOR,
  MIDI_MAX,
  MIDI_MIN,
  MIN_SEED,
  MIN_TEMPO_BPM,
} from './constants.ts';
import { expandRhythmicCandidates, isUndottedNoteValue } from './durations.ts';
import { MusicDomainError } from './errors.ts';
import { isValidMidiPitch, pitchesInScaleAndRange } from './pitches.ts';
import { isValidSeed } from './random.ts';
import {
  assertMeasureFillable,
  buildRhythmReachability,
  type RhythmReachability,
} from './rhythmGenerator.ts';
import { isPitchClass, isScaleType } from './scales.ts';
import { isSupportedDenominator, measureCapacityTicks } from './timeSignatures.ts';
import type {
  MelodyGenerationConfig,
  MidiPitch,
  RhythmGenerationConfig,
  RhythmicCandidate,
  RhythmicWeights,
} from './types.ts';

/**
 * Immutable generation inputs plus shared precomputation (pitches, candidates, reachability).
 * Produced by {@link prepareMelodyGeneration}; safe to reuse across measures.
 */
export type PreparedMelodyGeneration = {
  config: MelodyGenerationConfig;
  availablePitches: readonly MidiPitch[];
  candidates: readonly RhythmicCandidate[];
  capacityTicks: number;
  reachability: RhythmReachability;
};

function assertPositiveInteger(value: number, code: MusicDomainError['code'], label: string): void {
  if (!Number.isInteger(value) || value <= 0) {
    throw new MusicDomainError(code, `${label} must be a positive integer, received ${value}.`);
  }
}

function validateWeights(weights: RhythmGenerationConfig['weights']): void {
  if (weights === undefined) {
    return;
  }

  for (const [key, weight] of Object.entries(weights)) {
    if (weight === undefined) {
      continue;
    }
    if (!Number.isFinite(weight) || weight < 0) {
      throw new MusicDomainError(
        'INVALID_RHYTHMIC_WEIGHT',
        `Rhythmic weight for "${key}" must be a finite number >= 0, received ${weight}.`,
      );
    }
  }
}

/**
 * Deep-copy config fields so later mutation of the caller's objects cannot affect generation.
 */
function snapshotConfig(config: MelodyGenerationConfig): MelodyGenerationConfig {
  const weights: RhythmicWeights | undefined =
    config.rhythm.weights === undefined ? undefined : { ...config.rhythm.weights };

  const snapshot: MelodyGenerationConfig = {
    numberOfBars: config.numberOfBars,
    timeSignature: {
      numerator: config.timeSignature.numerator,
      denominator: config.timeSignature.denominator,
    },
    root: config.root,
    scale: config.scale,
    pitchRange: {
      min: config.pitchRange.min,
      max: config.pitchRange.max,
    },
    tempoBpm: config.tempoBpm,
    restProbability: config.restProbability,
    rhythm: {
      allowedNoteValues: [...config.rhythm.allowedNoteValues],
      allowDottedNotes: config.rhythm.allowDottedNotes,
      ...(weights === undefined ? {} : { weights }),
    },
  };

  if (config.seed !== undefined) {
    snapshot.seed = config.seed;
  }

  return snapshot;
}

/**
 * Validate a melody generation configuration and build shared generation state.
 * Reachability is computed once and reused for every measure.
 * The returned `config` is a snapshot; mutating the input afterward has no effect.
 */
export function prepareMelodyGeneration(
  config: MelodyGenerationConfig,
): PreparedMelodyGeneration {
  assertPositiveInteger(config.numberOfBars, 'INVALID_BAR_COUNT', 'numberOfBars');
  if (config.numberOfBars > MAX_NUMBER_OF_BARS) {
    throw new MusicDomainError(
      'CONFIGURATION_LIMIT_EXCEEDED',
      `numberOfBars must be <= ${MAX_NUMBER_OF_BARS}, received ${config.numberOfBars}.`,
    );
  }

  const { numerator, denominator } = config.timeSignature;
  assertPositiveInteger(numerator, 'INVALID_TIME_SIGNATURE', 'timeSignature.numerator');
  if (numerator > MAX_TIME_SIGNATURE_NUMERATOR) {
    throw new MusicDomainError(
      'CONFIGURATION_LIMIT_EXCEEDED',
      `timeSignature.numerator must be <= ${MAX_TIME_SIGNATURE_NUMERATOR}, received ${numerator}.`,
    );
  }
  if (!Number.isInteger(denominator)) {
    throw new MusicDomainError(
      'INVALID_TIME_SIGNATURE',
      `timeSignature.denominator must be an integer, received ${denominator}.`,
    );
  }
  if (!isSupportedDenominator(denominator)) {
    throw new MusicDomainError(
      'UNSUPPORTED_TIME_SIGNATURE_DENOMINATOR',
      `Unsupported time signature denominator ${denominator}. Supported: 1, 2, 4, 8, 16.`,
    );
  }

  if (
    !Number.isFinite(config.tempoBpm) ||
    config.tempoBpm < MIN_TEMPO_BPM ||
    config.tempoBpm > MAX_TEMPO_BPM
  ) {
    throw new MusicDomainError(
      'INVALID_TEMPO',
      `tempoBpm must be a finite number in [${MIN_TEMPO_BPM}, ${MAX_TEMPO_BPM}], received ${config.tempoBpm}.`,
    );
  }

  if (!isPitchClass(config.root)) {
    throw new MusicDomainError('INVALID_ROOT', `Unsupported root pitch class: ${config.root}.`);
  }
  if (!isScaleType(config.scale)) {
    throw new MusicDomainError('INVALID_SCALE', `Unsupported scale type: ${config.scale}.`);
  }

  const { min, max } = config.pitchRange;
  if (!isValidMidiPitch(min) || !isValidMidiPitch(max)) {
    throw new MusicDomainError(
      'INVALID_PITCH_RANGE',
      `pitchRange bounds must be integers in [${MIDI_MIN}, ${MIDI_MAX}], received min=${min}, max=${max}.`,
    );
  }
  if (min > max) {
    throw new MusicDomainError(
      'INVALID_PITCH_RANGE',
      `pitchRange.min (${min}) must be <= pitchRange.max (${max}).`,
    );
  }

  const { allowedNoteValues } = config.rhythm;
  if (!Array.isArray(allowedNoteValues) || allowedNoteValues.length === 0) {
    throw new MusicDomainError(
      'EMPTY_RHYTHM_CONFIGURATION',
      'allowedNoteValues must be a non-empty array.',
    );
  }
  for (const value of allowedNoteValues) {
    if (!isUndottedNoteValue(value)) {
      throw new MusicDomainError(
        'INVALID_ALLOWED_NOTE_VALUE',
        `Unsupported allowed note value: ${String(value)}.`,
      );
    }
  }

  if (
    !Number.isFinite(config.restProbability) ||
    config.restProbability < 0 ||
    config.restProbability > 1
  ) {
    throw new MusicDomainError(
      'INVALID_REST_PROBABILITY',
      `restProbability must be a finite number in [0, 1], received ${config.restProbability}.`,
    );
  }

  validateWeights(config.rhythm.weights);

  if (config.seed !== undefined && !isValidSeed(config.seed)) {
    throw new MusicDomainError(
      'INVALID_SEED',
      `seed must be an integer in [${MIN_SEED}, ${MAX_SEED}], received ${config.seed}.`,
    );
  }

  const snapshot = snapshotConfig(config);
  const availablePitches = pitchesInScaleAndRange(
    snapshot.root,
    snapshot.scale,
    snapshot.pitchRange,
  );
  if (availablePitches.length === 0) {
    throw new MusicDomainError(
      'EMPTY_PITCH_COLLECTION',
      'Pitch range contains no pitches from the selected scale.',
    );
  }

  const candidates = expandRhythmicCandidates(snapshot.rhythm);
  if (candidates.length === 0) {
    throw new MusicDomainError(
      'NO_FEASIBLE_DURATIONS',
      'No positively weighted rhythmic durations are available after applying weights.',
    );
  }

  const capacityTicks = measureCapacityTicks(snapshot.timeSignature);
  const reachability = buildRhythmReachability(capacityTicks, candidates);
  // Reachability uses only positively weighted, positive-duration candidates.
  // canFill[capacity] therefore already guarantees a feasible complete fill.
  assertMeasureFillable(reachability);

  return {
    config: snapshot,
    availablePitches,
    candidates,
    capacityTicks,
    reachability,
  };
}
