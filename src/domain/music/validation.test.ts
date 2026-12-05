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
import { prepareMelodyGeneration } from './validation.ts';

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

describe('prepareMelodyGeneration', () => {
  it('accepts a valid configuration and exposes reusable reachability', () => {
    const prepared = prepareMelodyGeneration(validConfig());
    expect(prepared.availablePitches.length).toBeGreaterThan(0);
    expect(prepared.capacityTicks).toBe(1920);
    expect(prepared.reachability.canFill[prepared.capacityTicks]).toBe(true);
    expect(prepared.candidates.length).toBeGreaterThan(0);
  });

  it('rejects non-positive or non-integer bar counts', () => {
    expect(() => prepareMelodyGeneration(validConfig({ numberOfBars: 0 }))).toThrow(
      MusicDomainError,
    );
    expect(() => prepareMelodyGeneration(validConfig({ numberOfBars: 1.5 }))).toThrow(
      /positive integer/,
    );
  });

  it('rejects oversized bar counts and numerators', () => {
    expect(() =>
      prepareMelodyGeneration(validConfig({ numberOfBars: MAX_NUMBER_OF_BARS + 1 })),
    ).toThrow(/CONFIGURATION_LIMIT_EXCEEDED|numberOfBars must be/);

    expect(() =>
      prepareMelodyGeneration(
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
      prepareMelodyGeneration(
        validConfig({ timeSignature: { numerator: 0, denominator: 4 } }),
      ),
    ).toThrow(MusicDomainError);

    expect(() =>
      prepareMelodyGeneration(
        validConfig({
          timeSignature: { numerator: 4, denominator: 3 as 4 },
        }),
      ),
    ).toThrow(/Unsupported time signature denominator/);
  });

  it('rejects invalid tempo values', () => {
    expect(() => prepareMelodyGeneration(validConfig({ tempoBpm: 0 }))).toThrow(
      /tempoBpm/,
    );
    expect(() =>
      prepareMelodyGeneration(validConfig({ tempoBpm: MAX_TEMPO_BPM + 1 })),
    ).toThrow(/tempoBpm/);
  });

  it('rejects invalid MIDI pitch ranges and empty scale intersections', () => {
    expect(() =>
      prepareMelodyGeneration(
        validConfig({ pitchRange: { min: -1, max: 60 } }),
      ),
    ).toThrow(/pitchRange/);

    expect(() =>
      prepareMelodyGeneration(
        validConfig({ pitchRange: { min: 70, max: 60 } }),
      ),
    ).toThrow(/must be <=/);

    expect(() =>
      prepareMelodyGeneration(
        validConfig({ pitchRange: { min: 61, max: 61 } }),
      ),
    ).toThrow(/EMPTY_PITCH_COLLECTION|no pitches/);
  });

  it('rejects empty rhythmic configurations and invalid allowed values', () => {
    expect(() =>
      prepareMelodyGeneration(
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
      prepareMelodyGeneration(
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
      prepareMelodyGeneration(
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
      prepareMelodyGeneration(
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
      prepareMelodyGeneration(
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
      prepareMelodyGeneration(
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
      prepareMelodyGeneration(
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
      prepareMelodyGeneration(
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
    expect(() => prepareMelodyGeneration(validConfig({ seed: MIN_SEED - 1 }))).toThrow(
      /seed must be an integer/,
    );
    expect(() => prepareMelodyGeneration(validConfig({ seed: MAX_SEED + 1 }))).toThrow(
      /seed must be an integer/,
    );
    expect(() => prepareMelodyGeneration(validConfig({ seed: 1.5 }))).toThrow(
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

    const prepared = prepareMelodyGeneration(config);
    expect(prepared.candidates.every((candidate) => candidate.weight === 1)).toBe(true);
  });

  it('returns a config snapshot that is isolated from later input mutation', () => {
    const config = validConfig({
      timeSignature: { numerator: 4, denominator: 4 },
      pitchRange: { min: 60, max: 72 },
      rhythm: {
        allowedNoteValues: ['quarter', 'eighth'],
        allowDottedNotes: false,
        weights: { quarter: 2, eighth: 1 },
        restProbability: 0.1,
      },
      seed: 7,
    });
    const prepared = prepareMelodyGeneration(config);

    expect(prepared.config).not.toBe(config);
    expect(prepared.config.timeSignature).not.toBe(config.timeSignature);
    expect(prepared.config.pitchRange).not.toBe(config.pitchRange);
    expect(prepared.config.rhythm).not.toBe(config.rhythm);
    expect(prepared.config.rhythm.allowedNoteValues).not.toBe(config.rhythm.allowedNoteValues);
    expect(prepared.config.rhythm.weights).not.toBe(config.rhythm.weights);

    config.numberOfBars = 99;
    config.tempoBpm = 12;
    config.root = 'F#';
    config.scale = 'naturalMinor';
    config.seed = 0;
    config.timeSignature.numerator = 7;
    config.timeSignature.denominator = 8;
    config.pitchRange.min = 0;
    config.pitchRange.max = 12;
    config.rhythm.allowDottedNotes = true;
    config.rhythm.restProbability = 1;
    config.rhythm.allowedNoteValues = ['whole'];
    if (config.rhythm.weights !== undefined) {
      config.rhythm.weights.quarter = 0;
    }

    expect(prepared.config).toEqual({
      numberOfBars: 2,
      timeSignature: { numerator: 4, denominator: 4 },
      root: 'C',
      scale: 'major',
      pitchRange: { min: 60, max: 72 },
      tempoBpm: 100,
      rhythm: {
        allowedNoteValues: ['quarter', 'eighth'],
        allowDottedNotes: false,
        weights: { quarter: 2, eighth: 1 },
        restProbability: 0.1,
      },
      seed: 7,
    });
  });
});
