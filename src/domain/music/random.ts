import { MAX_SEED, MIN_SEED } from './constants.ts';
import { invariantError } from './errors.ts';

/**
 * Abstraction over randomness for reproducible and injectable generation.
 * `next()` returns a float in the half-open interval [0, 1).
 */
export type RandomSource = {
  next: () => number;
};

function toUint32(seed: number): number {
  return seed >>> 0;
}

/**
 * Mulberry32 — compact seeded PRNG producing values in [0, 1).
 */
export function createSeededRandom(seed: number): RandomSource {
  let state = toUint32(seed);

  return {
    next(): number {
      state = toUint32(state + 0x6d2b79f5);
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

/** Non-deterministic source derived from the current time and Math.random entropy. */
export function createRandom(): RandomSource {
  const entropy =
    (Date.now() >>> 0) ^
    Math.floor(Math.random() * (MAX_SEED + 1));
  return createSeededRandom(entropy);
}

export function isValidSeed(seed: number): boolean {
  return Number.isInteger(seed) && seed >= MIN_SEED && seed <= MAX_SEED;
}

/** Pick a uniform integer index in [0, length). */
export function nextInt(random: RandomSource, length: number): number {
  if (length <= 0) {
    throw invariantError('nextInt requires a positive length');
  }
  return Math.floor(random.next() * length);
}
