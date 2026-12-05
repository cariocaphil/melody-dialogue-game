import { describe, expect, it } from 'vitest';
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
    expect(() => pickWeighted([], sequenceRandom([0]))).toThrow(
      'pickWeighted requires at least one item',
    );
  });
});
