import { describe, expect, it } from 'vitest';
import { PITCH_CLASSES } from './constants.ts';
import { isScaleType, scalePitchClasses, SCALE_INTERVALS, SCALE_TYPES } from './scales.ts';

describe('scales', () => {
  it('defines major and natural minor interval patterns', () => {
    expect(SCALE_INTERVALS.major).toEqual([0, 2, 4, 5, 7, 9, 11]);
    expect(SCALE_INTERVALS.naturalMinor).toEqual([0, 2, 3, 5, 7, 8, 10]);
  });

  it('derives isScaleType and SCALE_TYPES from the interval registry', () => {
    expect(SCALE_TYPES).toEqual(Object.keys(SCALE_INTERVALS));
    expect(SCALE_TYPES.every(isScaleType)).toBe(true);
    expect(isScaleType('major')).toBe(true);
    expect(isScaleType('naturalMinor')).toBe(true);
    expect(isScaleType('dorian')).toBe(false);
    expect(isScaleType('')).toBe(false);
  });

  it('produces seven pitch classes for every root and supported scale', () => {
    for (const root of PITCH_CLASSES) {
      for (const scale of SCALE_TYPES) {
        const classes = scalePitchClasses(root, scale);
        expect(classes).toHaveLength(7);
        expect(classes[0]).toBe(root);
        expect(new Set(classes).size).toBe(7);
      }
    }
  });

  it('computes known scale examples', () => {
    expect(scalePitchClasses('C', 'major')).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B']);
    expect(scalePitchClasses('A', 'naturalMinor')).toEqual([
      'A',
      'B',
      'C',
      'D',
      'E',
      'F',
      'G',
    ]);
    expect(scalePitchClasses('F#', 'major')).toEqual([
      'F#',
      'G#',
      'A#',
      'B',
      'C#',
      'D#',
      'F',
    ]);
  });
});
