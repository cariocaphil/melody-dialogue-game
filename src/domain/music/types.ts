export type PitchClass =
  | 'C'
  | 'C#'
  | 'D'
  | 'D#'
  | 'E'
  | 'F'
  | 'F#'
  | 'G'
  | 'G#'
  | 'A'
  | 'A#'
  | 'B';

export type ScaleType = 'major' | 'naturalMinor';

export type UndottedNoteValue = 'whole' | 'half' | 'quarter' | 'eighth' | 'sixteenth';

export type DottedNoteValue =
  | 'dottedWhole'
  | 'dottedHalf'
  | 'dottedQuarter'
  | 'dottedEighth'
  | 'dottedSixteenth';

export type NoteValue = UndottedNoteValue | DottedNoteValue;

/** MIDI note number in the closed interval [0, 127]. */
export type MidiPitch = number;

export type TimeSignatureDenominator = 1 | 2 | 4 | 8 | 16;

export type TimeSignature = {
  numerator: number;
  denominator: TimeSignatureDenominator;
};

export type PitchRange = {
  min: MidiPitch;
  max: MidiPitch;
};

export type MusicalKey = {
  root: PitchClass;
  scale: ScaleType;
};

export type Note = {
  kind: 'note';
  midi: MidiPitch;
  durationTicks: number;
  noteValue: NoteValue;
};

export type Rest = {
  kind: 'rest';
  durationTicks: number;
  noteValue: NoteValue;
};

export type MelodicEvent = Note | Rest;

export type Measure = {
  events: readonly MelodicEvent[];
};

export type Melody = {
  tempoBpm: number;
  timeSignature: TimeSignature;
  key: MusicalKey;
  measures: readonly Measure[];
};

/**
 * Relative selection weights for undotted note values.
 * Unspecified allowed values default to 1.
 * Zero disables a value; negative or non-finite values are invalid.
 */
export type RhythmicWeights = Partial<Record<UndottedNoteValue, number>>;

export type RhythmGenerationConfig = {
  allowedNoteValues: readonly UndottedNoteValue[];
  allowDottedNotes: boolean;
  weights?: RhythmicWeights;
};

export type MelodyGenerationConfig = {
  numberOfBars: number;
  timeSignature: TimeSignature;
  root: PitchClass;
  scale: ScaleType;
  pitchRange: PitchRange;
  tempoBpm: number;
  rhythm: RhythmGenerationConfig;
  /**
   * Probability that a selected duration is emitted as a rest instead of a pitched note.
   * Applied after rhythmic selection; not part of duration filling.
   */
  restProbability: number;
  /** Optional unsigned 32-bit seed for reproducible generation. */
  seed?: number;
};

/** A rhythmic candidate used during measure filling. */
export type RhythmicCandidate = {
  noteValue: NoteValue;
  durationTicks: number;
  weight: number;
};
