import { describe, expect, it } from 'vitest';
import { MusicDomainError } from './errors.ts';
import type { RandomSource } from './random.ts';
import { pickWeighted } from './weightedRandom.ts';

function sequenceRandom(values: number[]): RandomSource {
  let index = 0;
  return {
    next(): number {
      const value = values[index % values.length];
      index += 1;
      if (value === undefined) {
        throw new Error('sequence exhausted');
      }
      return value;
    },
  };
}

describe('weightedRandom', () => {
  it('selects by relative weights using injectable randomness', () => {
    const items = [
      { item: 'a', weight: 1 },
      { item: 'b', weight: 3 },
    ];

    // total = 4; threshold 0.0 → a; threshold just under 0.25 → a; 0.25 → b
    expect(pickWeighted(items, sequenceRandom([0]))).toBe('a');
    expect(pickWeighted(items, sequenceRandom([0.24]))).toBe('a');
    expect(pickWeighted(items, sequenceRandom([0.25]))).toBe('b');
    expect(pickWeighted(items, sequenceRandom([0.99]))).toBe('b');
  });

  it('throws when given an empty candidate list', () => {
    expect(() => pickWeighted([], sequenceRandom([0]))).toThrow(MusicDomainError);
    expect(() => pickWeighted([], sequenceRandom([0]))).toThrow(
      /pickWeighted requires at least one item/,
    );
  });

  it('throws MusicDomainError for non-positive weights', () => {
    expect(() =>
      pickWeighted([{ item: 'a', weight: 0 }], sequenceRandom([0])),
    ).toThrow(MusicDomainError);
    expect(() =>
      pickWeighted([{ item: 'a', weight: 0 }], sequenceRandom([0])),
    ).toThrow(/finite positive weights/);
  });

  it('preserves relative selection with extremely large finite weights', () => {
    const large = Number.MAX_VALUE / 4;
    const items = [
      { item: 'a', weight: large },
      { item: 'b', weight: large * 3 },
    ];

    // After normalizing by max (3*large), weights are 1/3 and 1; total = 4/3.
    // threshold < 0.25 of total → a; otherwise → b (same ratios as 1:3).
    expect(pickWeighted(items, sequenceRandom([0]))).toBe('a');
    expect(pickWeighted(items, sequenceRandom([0.24]))).toBe('a');
    expect(pickWeighted(items, sequenceRandom([0.25]))).toBe('b');
    expect(pickWeighted(items, sequenceRandom([0.99]))).toBe('b');
  });

  it('handles Number.MAX_VALUE without overflowing to Infinity', () => {
    const items = [
      { item: 'solo', weight: Number.MAX_VALUE },
      { item: 'also', weight: Number.MAX_VALUE },
    ];

    expect(pickWeighted(items, sequenceRandom([0]))).toBe('solo');
    expect(pickWeighted(items, sequenceRandom([0.5]))).toBe('also');
    expect(pickWeighted(items, sequenceRandom([0.999]))).toBe('also');
  });
});
