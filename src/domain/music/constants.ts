import type { NoteValue, PitchClass, TimeSignatureDenominator, UndottedNoteValue } from './types.ts';

/** Integer ticks representing one quarter note. */
export const TICKS_PER_QUARTER = 480;

export const TICKS_PER_WHOLE = TICKS_PER_QUARTER * 4;
export const TICKS_PER_HALF = TICKS_PER_QUARTER * 2;
export const TICKS_PER_EIGHTH = TICKS_PER_QUARTER / 2;
export const TICKS_PER_SIXTEENTH = TICKS_PER_QUARTER / 4;

export const TICKS_PER_DOTTED_WHOLE = (TICKS_PER_WHOLE * 3) / 2;
export const TICKS_PER_DOTTED_HALF = (TICKS_PER_HALF * 3) / 2;
export const TICKS_PER_DOTTED_QUARTER = (TICKS_PER_QUARTER * 3) / 2;
export const TICKS_PER_DOTTED_EIGHTH = (TICKS_PER_EIGHTH * 3) / 2;
export const TICKS_PER_DOTTED_SIXTEENTH = (TICKS_PER_SIXTEENTH * 3) / 2;

export const NOTE_VALUE_TICKS: Readonly<Record<NoteValue, number>> = {
  whole: TICKS_PER_WHOLE,
  half: TICKS_PER_HALF,
  quarter: TICKS_PER_QUARTER,
  eighth: TICKS_PER_EIGHTH,
  sixteenth: TICKS_PER_SIXTEENTH,
  dottedWhole: TICKS_PER_DOTTED_WHOLE,
  dottedHalf: TICKS_PER_DOTTED_HALF,
  dottedQuarter: TICKS_PER_DOTTED_QUARTER,
  dottedEighth: TICKS_PER_DOTTED_EIGHTH,
  dottedSixteenth: TICKS_PER_DOTTED_SIXTEENTH,
};

export const UNDOTTED_NOTE_VALUES: readonly UndottedNoteValue[] = [
  'whole',
  'half',
  'quarter',
  'eighth',
  'sixteenth',
] as const;

export const ALL_NOTE_VALUES: readonly NoteValue[] = [
  ...UNDOTTED_NOTE_VALUES,
  'dottedWhole',
  'dottedHalf',
  'dottedQuarter',
  'dottedEighth',
  'dottedSixteenth',
] as const;

export const DOTTED_FROM_UNDOTTED: Readonly<Record<UndottedNoteValue, NoteValue>> = {
  whole: 'dottedWhole',
  half: 'dottedHalf',
  quarter: 'dottedQuarter',
  eighth: 'dottedEighth',
  sixteenth: 'dottedSixteenth',
};

export const PITCH_CLASSES: readonly PitchClass[] = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const;

export const PITCH_CLASS_TO_SEMITONE: Readonly<Record<PitchClass, number>> = {
  C: 0,
  'C#': 1,
  D: 2,
  'D#': 3,
  E: 4,
  F: 5,
  'F#': 6,
  G: 7,
  'G#': 8,
  A: 9,
  'A#': 10,
  B: 11,
};

export const MIDI_MIN = 0;
export const MIDI_MAX = 127;

/** Maximum number of measures allowed in one generation. */
export const MAX_NUMBER_OF_BARS = 64;

/** Maximum time-signature numerator (beats / beat-groups per bar). */
export const MAX_TIME_SIGNATURE_NUMERATOR = 32;

/** Inclusive tempo bounds in quarter-note BPM. */
export const MIN_TEMPO_BPM = 1;
export const MAX_TEMPO_BPM = 400;

/**
 * Inclusive seed range for the mulberry32 generator (unsigned 32-bit integers).
 */
export const MIN_SEED = 0;
export const MAX_SEED = 0xffff_ffff;

export const SUPPORTED_TIME_SIGNATURE_DENOMINATORS: readonly TimeSignatureDenominator[] = [
  1, 2, 4, 8, 16,
] as const;

/** Default relative weight when an allowed note value has no explicit weight. */
export const DEFAULT_RHYTHMIC_WEIGHT = 1;
