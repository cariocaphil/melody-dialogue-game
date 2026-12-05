import { describe, expect, it } from 'vitest';
import { expandRhythmicCandidates } from './durations.ts';
import { MusicDomainError } from './errors.ts';
import { createSeededRandom } from './random.ts';
import {
  assertMeasureFillable,
  buildRhythmReachability,
  fillMeasureDurations,
} from './rhythmGenerator.ts';
import { measureCapacityTicks } from './timeSignatures.ts';
import type { RhythmicCandidate, TimeSignature } from './types.ts';

function candidatesFrom(
  allowedNoteValues: Array<'whole' | 'half' | 'quarter' | 'eighth' | 'sixteenth'>,
  allowDottedNotes = false,
  weights?: Partial<Record<'whole' | 'half' | 'quarter' | 'eighth' | 'sixteenth', number>>,
): RhythmicCandidate[] {
  return expandRhythmicCandidates({
    allowedNoteValues,
    allowDottedNotes,
    weights,
    restProbability: 0,
  });
}

describe('rhythmGenerator', () => {
  it('fills simple and compound meters exactly', () => {
    const meters: TimeSignature[] = [
      { numerator: 2, denominator: 4 },
      { numerator: 3, denominator: 4 },
      { numerator: 4, denominator: 4 },
      { numerator: 6, denominator: 8 },
      { numerator: 9, denominator: 8 },
      { numerator: 12, denominator: 8 },
    ];

    for (const timeSignature of meters) {
      const capacity = measureCapacityTicks(timeSignature);
      const candidates = candidatesFrom(['whole', 'half', 'quarter', 'eighth', 'sixteenth'], true);
      const reachability = buildRhythmReachability(capacity, candidates);
      const selected = fillMeasureDurations(candidates, reachability, createSeededRandom(7));
      const total = selected.reduce((sum, item) => sum + item.durationTicks, 0);
      expect(total).toBe(capacity);
    }
  });

  it('fills asymmetric meters such as 5/4 and 7/8 exactly', () => {
    for (const timeSignature of [
      { numerator: 5, denominator: 4 as const },
      { numerator: 7, denominator: 8 as const },
    ]) {
      const capacity = measureCapacityTicks(timeSignature);
      const candidates = candidatesFrom(['quarter', 'eighth', 'sixteenth'], true);
      const reachability = buildRhythmReachability(capacity, candidates);
      const selected = fillMeasureDurations(candidates, reachability, createSeededRandom(99));
      expect(selected.reduce((sum, item) => sum + item.durationTicks, 0)).toBe(capacity);
    }
  });

  it('supports dotted note generation without inventing disallowed values', () => {
    const capacity = measureCapacityTicks({ numerator: 3, denominator: 4 });
    const candidates = candidatesFrom(['quarter'], true);
    const reachability = buildRhythmReachability(capacity, candidates);
    const selected = fillMeasureDurations(candidates, reachability, createSeededRandom(3));

    expect(selected.every((item) => item.noteValue === 'quarter' || item.noteValue === 'dottedQuarter')).toBe(
      true,
    );
    expect(selected.reduce((sum, item) => sum + item.durationTicks, 0)).toBe(capacity);
  });

  it('rejects configurations that cannot fill a measure', () => {
    const capacity = measureCapacityTicks({ numerator: 3, denominator: 4 });
    const candidates = candidatesFrom(['whole']);
    const reachability = buildRhythmReachability(capacity, candidates);

    expect(() => assertMeasureFillable(reachability)).toThrow(MusicDomainError);
    expect(() => assertMeasureFillable(reachability)).toThrow(
      /cannot fill a complete measure exactly/,
    );
  });

  it('never leaves an unreachable remainder', () => {
    // Quarters and sixteenths with dotted variants enabled → quarter, dottedQuarter,
    // sixteenth, and dottedSixteenth in 4/4 (1920). Reachability must still avoid
    // stuck remainders under heavy weight toward longer values.
    const capacity = 1920;
    const candidates = candidatesFrom(['quarter', 'sixteenth'], true, {
      quarter: 100,
      sixteenth: 1,
    });
    const reachability = buildRhythmReachability(capacity, candidates);

    for (let seed = 0; seed < 20; seed += 1) {
      const selected = fillMeasureDurations(candidates, reachability, createSeededRandom(seed));
      expect(selected.reduce((sum, item) => sum + item.durationTicks, 0)).toBe(capacity);
    }
  });

  it('ignores zero-duration candidates so measure filling still progresses', () => {
    const capacity = measureCapacityTicks({ numerator: 4, denominator: 4 });
    const candidates: RhythmicCandidate[] = [
      { noteValue: 'quarter', durationTicks: 0, weight: 1_000 },
      { noteValue: 'quarter', durationTicks: 480, weight: 1 },
    ];
    const reachability = buildRhythmReachability(capacity, candidates);
    const selected = fillMeasureDurations(candidates, reachability, createSeededRandom(1));

    expect(selected.every((item) => item.durationTicks > 0)).toBe(true);
    expect(selected.reduce((sum, item) => sum + item.durationTicks, 0)).toBe(capacity);
  });

  it('reuses the same reachability table for multiple measures', () => {
    const capacity = measureCapacityTicks({ numerator: 4, denominator: 4 });
    const candidates = candidatesFrom(['quarter', 'eighth']);
    const reachability = buildRhythmReachability(capacity, candidates);

    const first = fillMeasureDurations(candidates, reachability, createSeededRandom(1));
    const second = fillMeasureDurations(candidates, reachability, createSeededRandom(2));

    expect(first.reduce((sum, item) => sum + item.durationTicks, 0)).toBe(capacity);
    expect(second.reduce((sum, item) => sum + item.durationTicks, 0)).toBe(capacity);
    expect(reachability.canFill[capacity]).toBe(true);
  });
});
