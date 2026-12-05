import { describe, expect, it } from 'vitest';
import {
  MAX_NUMBER_OF_BARS,
  MAX_SEED,
  MAX_TEMPO_BPM,
  MAX_TIME_SIGNATURE_NUMERATOR,
  MIN_SEED,
} from './constants.ts';
import { MusicDomainError } from './errors.ts';
import type { MelodyGenerationConfig } from './types.ts';
import { validateMelodyGenerationConfig } from './validation.ts';

function validConfig(
  overrides: Partial<MelodyGenerationConfig> = {},
): MelodyGenerationConfig {
  const { rhythm: rhythmOverrides, ...rest } = overrides;

  return {
    numberOfBars: 2,
    timeSignature: { numerator: 4, denominator: 4 },
    root: 'C',
    scale: 'major',
    pitchRange: { min: 60, max: 72 },
    tempoBpm: 100,
    seed: 42,
    ...rest,
    rhythm: {
      allowedNoteValues: ['quarter', 'eighth'],
      allowDottedNotes: false,
      weights: { quarter: 2, eighth: 1 },
      restProbability: 0.1,
      ...rhythmOverrides,
    },
  };
}

describe('validation', () => {
  it('accepts a valid configuration and exposes reusable reachability', () => {
    const validated = validateMelodyGenerationConfig(validConfig());
    expect(validated.availablePitches.length).toBeGreaterThan(0);
    expect(validated.capacityTicks).toBe(1920);
    expect(validated.reachability.canFill[validated.capacityTicks]).toBe(true);
    expect(validated.candidates.length).toBeGreaterThan(0);
  });

  it('rejects non-positive or non-integer bar counts', () => {
    expect(() => validateMelodyGenerationConfig(validConfig({ numberOfBars: 0 }))).toThrow(
      MusicDomainError,
    );
    expect(() => validateMelodyGenerationConfig(validConfig({ numberOfBars: 1.5 }))).toThrow(
      /positive integer/,
    );
  });

  it('rejects oversized bar counts and numerators', () => {
    expect(() =>
      validateMelodyGenerationConfig(validConfig({ numberOfBars: MAX_NUMBER_OF_BARS + 1 })),
    ).toThrow(/CONFIGURATION_LIMIT_EXCEEDED|numberOfBars must be/);

    expect(() =>
      validateMelodyGenerationConfig(
        validConfig({
          timeSignature: {
            numerator: MAX_TIME_SIGNATURE_NUMERATOR + 1,
            denominator: 4,
          },
        }),
      ),
    ).toThrow(/numerator must be/);
  });

  it('rejects invalid and unsupported time signatures', () => {
    expect(() =>
      validateMelodyGenerationConfig(
        validConfig({ timeSignature: { numerator: 0, denominator: 4 } }),
      ),
    ).toThrow(MusicDomainError);

    expect(() =>
      validateMelodyGenerationConfig(
        validConfig({
          timeSignature: { numerator: 4, denominator: 3 as 4 },
        }),
      ),
    ).toThrow(/Unsupported time signature denominator/);
  });

  it('rejects invalid tempo values', () => {
    expect(() => validateMelodyGenerationConfig(validConfig({ tempoBpm: 0 }))).toThrow(
      /tempoBpm/,
    );
    expect(() =>
      validateMelodyGenerationConfig(validConfig({ tempoBpm: MAX_TEMPO_BPM + 1 })),
    ).toThrow(/tempoBpm/);
  });

  it('rejects invalid MIDI pitch ranges and empty scale intersections', () => {
    expect(() =>
      validateMelodyGenerationConfig(
        validConfig({ pitchRange: { min: -1, max: 60 } }),
      ),
    ).toThrow(/pitchRange/);

    expect(() =>
      validateMelodyGenerationConfig(
        validConfig({ pitchRange: { min: 70, max: 60 } }),
      ),
    ).toThrow(/must be <=/);

    expect(() =>
      validateMelodyGenerationConfig(
        validConfig({ pitchRange: { min: 61, max: 61 } }),
      ),
    ).toThrow(/EMPTY_PITCH_COLLECTION|no pitches/);
  });

  it('rejects empty rhythmic configurations and invalid allowed values', () => {
    expect(() =>
      validateMelodyGenerationConfig(
        validConfig({
          rhythm: {
            allowedNoteValues: [],
            allowDottedNotes: false,
            restProbability: 0,
          },
        }),
      ),
    ).toThrow(/allowedNoteValues/);

    expect(() =>
      validateMelodyGenerationConfig(
        validConfig({
          rhythm: {
            allowedNoteValues: ['quarter', 'triplet' as 'quarter'],
            allowDottedNotes: false,
            restProbability: 0,
          },
        }),
      ),
    ).toThrow(/Unsupported allowed note value/);
  });

  it('rejects negative and non-finite rhythmic weights', () => {
    expect(() =>
      validateMelodyGenerationConfig(
        validConfig({
          rhythm: {
            allowedNoteValues: ['quarter'],
            allowDottedNotes: false,
            weights: { quarter: -1 },
            restProbability: 0,
          },
        }),
      ),
    ).toThrow(/INVALID_RHYTHMIC_WEIGHT|finite number >= 0/);

    expect(() =>
      validateMelodyGenerationConfig(
        validConfig({
          rhythm: {
            allowedNoteValues: ['quarter'],
            allowDottedNotes: false,
            weights: { quarter: Number.NaN },
            restProbability: 0,
          },
        }),
      ),
    ).toThrow(/INVALID_RHYTHMIC_WEIGHT|finite number >= 0/);
  });

  it('rejects configurations where every weight is zero', () => {
    expect(() =>
      validateMelodyGenerationConfig(
        validConfig({
          rhythm: {
            allowedNoteValues: ['quarter', 'eighth'],
            allowDottedNotes: false,
            weights: { quarter: 0, eighth: 0 },
            restProbability: 0,
          },
        }),
      ),
    ).toThrow(/NO_FEASIBLE_DURATIONS|positively weighted/);
  });

  it('rejects impossible measure configurations', () => {
    expect(() =>
      validateMelodyGenerationConfig(
        validConfig({
          timeSignature: { numerator: 3, denominator: 4 },
          rhythm: {
            allowedNoteValues: ['whole'],
            allowDottedNotes: false,
            restProbability: 0,
          },
        }),
      ),
    ).toThrow(/IMPOSSIBLE_MEASURE_FILL|cannot fill/);
  });

  it('rejects rest probabilities outside [0, 1]', () => {
    expect(() =>
      validateMelodyGenerationConfig(
        validConfig({
          rhythm: {
            allowedNoteValues: ['quarter'],
            allowDottedNotes: false,
            restProbability: -0.1,
          },
        }),
      ),
    ).toThrow(/restProbability/);

    expect(() =>
      validateMelodyGenerationConfig(
        validConfig({
          rhythm: {
            allowedNoteValues: ['quarter'],
            allowDottedNotes: false,
            restProbability: 1.1,
          },
        }),
      ),
    ).toThrow(/restProbability/);
  });

  it('rejects seeds outside the supported uint32 range', () => {
    expect(() => validateMelodyGenerationConfig(validConfig({ seed: MIN_SEED - 1 }))).toThrow(
      /seed must be an integer/,
    );
    expect(() => validateMelodyGenerationConfig(validConfig({ seed: MAX_SEED + 1 }))).toThrow(
      /seed must be an integer/,
    );
    expect(() => validateMelodyGenerationConfig(validConfig({ seed: 1.5 }))).toThrow(
      /seed must be an integer/,
    );
  });

  it('defaults missing weights to 1 and still validates successfully', () => {
    const config: MelodyGenerationConfig = {
      numberOfBars: 2,
      timeSignature: { numerator: 4, denominator: 4 },
      root: 'C',
      scale: 'major',
      pitchRange: { min: 60, max: 72 },
      tempoBpm: 100,
      rhythm: {
        allowedNoteValues: ['quarter', 'eighth'],
        allowDottedNotes: false,
        restProbability: 0,
      },
    };

    const validated = validateMelodyGenerationConfig(config);
    expect(validated.candidates.every((candidate) => candidate.weight === 1)).toBe(true);
  });
});
