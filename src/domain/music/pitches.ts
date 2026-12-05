import { MIDI_MAX, MIDI_MIN, PITCH_CLASS_TO_SEMITONE } from './constants.ts';
import { invariantError } from './errors.ts';
import { scaleSemitoneClasses } from './scales.ts';
import type { MidiPitch, PitchClass, PitchRange, ScaleType } from './types.ts';

export function isValidMidiPitch(value: number): boolean {
  return Number.isInteger(value) && value >= MIDI_MIN && value <= MIDI_MAX;
}

export function midiFromPitchClassOctave(pitchClass: PitchClass, octave: number): MidiPitch {
  return (octave + 1) * 12 + PITCH_CLASS_TO_SEMITONE[pitchClass];
}

export function pitchClassFromMidi(midi: MidiPitch): PitchClass {
  const semitone = ((midi % 12) + 12) % 12;
  const pitchClasses = Object.entries(PITCH_CLASS_TO_SEMITONE) as [PitchClass, number][];
  const match = pitchClasses.find(([, value]) => value === semitone);
  if (match === undefined) {
    throw invariantError(`Unable to resolve pitch class for MIDI ${midi}`);
  }
  return match[0];
}

/**
 * All MIDI pitches in [range.min, range.max] that belong to the given key/scale.
 */
export function pitchesInScaleAndRange(
  root: PitchClass,
  scale: ScaleType,
  range: PitchRange,
): MidiPitch[] {
  const semitones = scaleSemitoneClasses(root, scale);
  const pitches: MidiPitch[] = [];

  for (let midi = range.min; midi <= range.max; midi += 1) {
    const classSemitone = ((midi % 12) + 12) % 12;
    if (semitones.has(classSemitone)) {
      pitches.push(midi);
    }
  }

  return pitches;
}
