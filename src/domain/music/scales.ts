import { PITCH_CLASSES, PITCH_CLASS_TO_SEMITONE } from './constants.ts';
import { invariantError } from './errors.ts';
import type { PitchClass, ScaleType } from './types.ts';

/**
 * Semitone offsets from the root for each supported scale.
 * Extensible: add a `ScaleType` union member and a matching entry here;
 * generation and `isScaleType` read only this registry.
 */
export const SCALE_INTERVALS: Readonly<Record<ScaleType, readonly number[]>> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  naturalMinor: [0, 2, 3, 5, 7, 8, 10],
};

/** Supported scale identifiers, derived from {@link SCALE_INTERVALS}. */
export const SCALE_TYPES = Object.keys(SCALE_INTERVALS) as ScaleType[];

export function isScaleType(value: string): value is ScaleType {
  return Object.hasOwn(SCALE_INTERVALS, value);
}

export function isPitchClass(value: string): value is PitchClass {
  return (PITCH_CLASSES as readonly string[]).includes(value);
}

/** Pitch classes belonging to the given key and scale, in ascending chromatic order from the root. */
export function scalePitchClasses(root: PitchClass, scale: ScaleType): PitchClass[] {
  const rootSemitone = PITCH_CLASS_TO_SEMITONE[root];
  const intervals = SCALE_INTERVALS[scale];

  return intervals.map((interval) => {
    const semitone = (rootSemitone + interval) % 12;
    const pitchClass = PITCH_CLASSES[semitone];
    if (pitchClass === undefined) {
      throw invariantError(`Unexpected semitone index: ${semitone}`);
    }
    return pitchClass;
  });
}

/** Semitone classes (0–11) present in the scale. */
export function scaleSemitoneClasses(root: PitchClass, scale: ScaleType): ReadonlySet<number> {
  const rootSemitone = PITCH_CLASS_TO_SEMITONE[root];
  const intervals = SCALE_INTERVALS[scale];
  return new Set(intervals.map((interval) => (rootSemitone + interval) % 12));
}
