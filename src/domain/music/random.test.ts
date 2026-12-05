import { describe, expect, it } from 'vitest';
import { MAX_SEED, MIN_SEED } from './constants.ts';
import { MusicDomainError } from './errors.ts';
import { createSeededRandom, isValidSeed, nextInt } from './random.ts';

describe('random', () => {
  it('produces deterministic sequences for the same seed', () => {
    const a = createSeededRandom(42);
    const b = createSeededRandom(42);

    const sequenceA = Array.from({ length: 8 }, () => a.next());
    const sequenceB = Array.from({ length: 8 }, () => b.next());

    expect(sequenceA).toEqual(sequenceB);
  });

  it('produces different sequences for different seeds', () => {
    const a = createSeededRandom(1);
    const b = createSeededRandom(2);

    expect(a.next()).not.toBe(b.next());
  });

  it('returns values in [0, 1)', () => {
    const random = createSeededRandom(12345);
    for (let i = 0; i < 100; i += 1) {
      const value = random.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('validates the supported seed range', () => {
    expect(isValidSeed(MIN_SEED)).toBe(true);
    expect(isValidSeed(MAX_SEED)).toBe(true);
    expect(isValidSeed(42)).toBe(true);
    expect(isValidSeed(-1)).toBe(false);
    expect(isValidSeed(MAX_SEED + 1)).toBe(false);
    expect(isValidSeed(1.5)).toBe(false);
    expect(isValidSeed(Number.NaN)).toBe(false);
  });

  it('selects integer indices with an injectable source', () => {
    const random = {
      next: () => 0.999,
    };
    expect(nextInt(random, 4)).toBe(3);
  });

  it('rejects non-positive lengths with MusicDomainError', () => {
    const random = { next: () => 0 };
    expect(() => nextInt(random, 0)).toThrow(MusicDomainError);
    expect(() => nextInt(random, 0)).toThrow(/positive length/);
  });
});
