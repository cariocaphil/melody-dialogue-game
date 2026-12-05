import { describe, expect, it } from 'vitest';
import { NOTE_VALUE_TICKS, PITCH_CLASSES } from './constants.ts';
import { MusicDomainError } from './errors.ts';
import {
  generateMelody,
  measureDurationTicks,
  melodyDurationTicks,
} from './melodyGenerator.ts';
import { pitchClassFromMidi } from './pitches.ts';
import { scalePitchClasses } from './scales.ts';
import { measureCapacityTicks } from './timeSignatures.ts';
import type { MelodyGenerationConfig, ScaleType } from './types.ts';

function baseConfig(
  overrides: Partial<MelodyGenerationConfig> = {},
): MelodyGenerationConfig {
  const { rhythm: rhythmOverrides, ...rest } = overrides;

  return {
    numberOfBars: 4,
    timeSignature: { numerator: 4, denominator: 4 },
    root: 'C',
    scale: 'major',
    pitchRange: { min: 60, max: 84 },
    tempoBpm: 100,
    seed: 42,
    ...rest,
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
      restProbability: 0.1,
      ...rhythmOverrides,
    },
  };
}

describe('melodyGenerator', () => {
  it('generates the requested number of measures with exact durations', () => {
    const config = baseConfig({ numberOfBars: 6 });
    const melody = generateMelody(config);
    const capacity = measureCapacityTicks(config.timeSignature);

    expect(melody.measures).toHaveLength(6);
    for (const measure of melody.measures) {
      expect(measureDurationTicks(measure)).toBe(capacity);
    }
    expect(melodyDurationTicks(melody)).toBe(capacity * 6);
  });

  it('keeps note values and tick durations consistent', () => {
    const melody = generateMelody(baseConfig({ seed: 11 }));

    for (const measure of melody.measures) {
      for (const event of measure.events) {
        expect(event.durationTicks).toBe(NOTE_VALUE_TICKS[event.noteValue]);
        expect(event.durationTicks).toBeGreaterThan(0);
      }
    }
  });

  it('only emits pitches from the configured scale and range', () => {
    const config = baseConfig({
      root: 'D',
      scale: 'naturalMinor',
      pitchRange: { min: 50, max: 70 },
      rhythm: {
        allowedNoteValues: ['quarter', 'eighth'],
        allowDottedNotes: false,
        restProbability: 0,
      },
      seed: 8,
    });
    const allowedClasses = new Set(scalePitchClasses(config.root, config.scale));
    const melody = generateMelody(config);

    for (const measure of melody.measures) {
      for (const event of measure.events) {
        expect(event.kind).toBe('note');
        if (event.kind !== 'note') {
          continue;
        }
        expect(event.midi).toBeGreaterThanOrEqual(config.pitchRange.min);
        expect(event.midi).toBeLessThanOrEqual(config.pitchRange.max);
        expect(allowedClasses.has(pitchClassFromMidi(event.midi))).toBe(true);
      }
    }
  });

  it('is deterministic for identical seeds', () => {
    const config = baseConfig({ seed: 123 });
    const first = generateMelody(config);
    const second = generateMelody(config);
    expect(first).toEqual(second);
  });

  it('does not share a mutable time signature object with the input config', () => {
    const config = baseConfig({
      timeSignature: { numerator: 4, denominator: 4 },
      seed: 3,
    });
    const melody = generateMelody(config);

    expect(melody.timeSignature).toEqual({ numerator: 4, denominator: 4 });
    expect(melody.timeSignature).not.toBe(config.timeSignature);

    config.timeSignature.numerator = 7;
    config.timeSignature.denominator = 8;

    expect(melody.timeSignature).toEqual({ numerator: 4, denominator: 4 });
  });

  it('produces different melodies for different seeds', () => {
    const a = generateMelody(baseConfig({ seed: 1 }));
    const b = generateMelody(baseConfig({ seed: 2 }));
    expect(a).not.toEqual(b);
  });

  it('emits only notes when restProbability is 0', () => {
    const melody = generateMelody(
      baseConfig({
        rhythm: {
          allowedNoteValues: ['quarter'],
          allowDottedNotes: false,
          restProbability: 0,
        },
        seed: 5,
      }),
    );

    expect(melody.measures.flatMap((measure) => measure.events).every((event) => event.kind === 'note')).toBe(
      true,
    );
  });

  it('emits only rests when restProbability is 1', () => {
    const melody = generateMelody(
      baseConfig({
        rhythm: {
          allowedNoteValues: ['quarter'],
          allowDottedNotes: false,
          restProbability: 1,
        },
        seed: 5,
      }),
    );

    expect(melody.measures.flatMap((measure) => measure.events).every((event) => event.kind === 'rest')).toBe(
      true,
    );
  });

  it('generates across multiple keys, scales, ranges, and meters', () => {
    const scales: ScaleType[] = ['major', 'naturalMinor'];
    const meters = [
      { numerator: 2, denominator: 4 as const },
      { numerator: 5, denominator: 4 as const },
      { numerator: 7, denominator: 8 as const },
      { numerator: 6, denominator: 8 as const },
    ];

    for (const root of PITCH_CLASSES) {
      for (const scale of scales) {
        for (const timeSignature of meters) {
          const config = baseConfig({
            root,
            scale,
            timeSignature,
            numberOfBars: 2,
            pitchRange: { min: 48, max: 84 },
            seed: 42,
            rhythm: {
              allowedNoteValues: ['quarter', 'eighth', 'sixteenth'],
              allowDottedNotes: true,
              restProbability: 0.2,
            },
          });
          const melody = generateMelody(config);
          const capacity = measureCapacityTicks(timeSignature);
          expect(melody.measures).toHaveLength(2);
          expect(melodyDurationTicks(melody)).toBe(capacity * 2);
        }
      }
    }
  });

  it('does not let duplicate allowed note values change deterministic output', () => {
    const unique = generateMelody(
      baseConfig({
        seed: 77,
        rhythm: {
          allowedNoteValues: ['quarter', 'eighth'],
          allowDottedNotes: false,
          weights: { quarter: 2, eighth: 1 },
          restProbability: 0,
        },
      }),
    );
    const duplicated = generateMelody(
      baseConfig({
        seed: 77,
        rhythm: {
          allowedNoteValues: ['quarter', 'eighth', 'quarter', 'eighth', 'quarter'],
          allowDottedNotes: false,
          weights: { quarter: 2, eighth: 1 },
          restProbability: 0,
        },
      }),
    );

    expect(duplicated).toEqual(unique);
  });

  it('rejects invalid configurations explicitly', () => {
    expect(() =>
      generateMelody(
        baseConfig({
          timeSignature: { numerator: 3, denominator: 4 },
          rhythm: {
            allowedNoteValues: ['whole'],
            allowDottedNotes: false,
            restProbability: 0,
          },
        }),
      ),
    ).toThrow(MusicDomainError);
  });

  it('only uses permitted durations from the configuration', () => {
    const melody = generateMelody(
      baseConfig({
        seed: 9,
        rhythm: {
          allowedNoteValues: ['eighth'],
          allowDottedNotes: true,
          restProbability: 0,
        },
      }),
    );

    for (const measure of melody.measures) {
      for (const event of measure.events) {
        expect(['eighth', 'dottedEighth']).toContain(event.noteValue);
      }
    }
  });
});
