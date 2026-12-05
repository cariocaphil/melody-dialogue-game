import { pitchClassFromMidi } from '../domain/music/pitches.ts';
import type { MidiPitch } from '../domain/music/types.ts';

/** MIDI number of concert A4. */
export const A4_MIDI = 69;

/** Frequency in Hz of concert A4. */
export const A4_HZ = 440;

/** Convert a MIDI pitch to frequency in hertz (equal temperament). */
export function midiToFrequency(midi: MidiPitch): number {
  return A4_HZ * 2 ** ((midi - A4_MIDI) / 12);
}

/**
 * Convert a MIDI pitch to a scientific pitch name such as `"C4"` or `"F#3"`.
 * Octave numbering follows the MIDI convention where MIDI 60 is C4.
 */
export function midiToNoteName(midi: MidiPitch): string {
  const pitchClass = pitchClassFromMidi(midi);
  const octave = Math.floor(midi / 12) - 1;
  return `${pitchClass}${octave}`;
}
