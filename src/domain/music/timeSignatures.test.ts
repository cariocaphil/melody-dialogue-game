import { describe, expect, it } from 'vitest';
import { TICKS_PER_QUARTER, TICKS_PER_WHOLE } from './constants.ts';
import { isSupportedDenominator, measureCapacityTicks } from './timeSignatures.ts';

describe('timeSignatures', () => {
  it('accepts supported denominators only', () => {
    expect(isSupportedDenominator(1)).toBe(true);
    expect(isSupportedDenominator(2)).toBe(true);
    expect(isSupportedDenominator(4)).toBe(true);
    expect(isSupportedDenominator(8)).toBe(true);
    expect(isSupportedDenominator(16)).toBe(true);
    expect(isSupportedDenominator(3)).toBe(false);
    expect(isSupportedDenominator(6)).toBe(false);
  });

  it('calculates measure capacity for simple, compound, and asymmetric meters', () => {
    expect(measureCapacityTicks({ numerator: 2, denominator: 4 })).toBe(2 * TICKS_PER_QUARTER);
    expect(measureCapacityTicks({ numerator: 3, denominator: 4 })).toBe(3 * TICKS_PER_QUARTER);
    expect(measureCapacityTicks({ numerator: 4, denominator: 4 })).toBe(4 * TICKS_PER_QUARTER);
    expect(measureCapacityTicks({ numerator: 5, denominator: 4 })).toBe(5 * TICKS_PER_QUARTER);

    const eighth = TICKS_PER_WHOLE / 8;
    expect(measureCapacityTicks({ numerator: 6, denominator: 8 })).toBe(6 * eighth);
    expect(measureCapacityTicks({ numerator: 7, denominator: 8 })).toBe(7 * eighth);
    expect(measureCapacityTicks({ numerator: 9, denominator: 8 })).toBe(9 * eighth);
    expect(measureCapacityTicks({ numerator: 12, denominator: 8 })).toBe(12 * eighth);
  });
});
