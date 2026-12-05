import { describe, expect, it } from 'vitest';
import {
  midiFromPitchClassOctave,
  pitchClassFromMidi,
  pitchesInScaleAndRange,
} from './pitches.ts';

describe('pitches', () => {
  it('converts pitch class and octave to MIDI', () => {
    expect(midiFromPitchClassOctave('C', 4)).toBe(60);
    expect(midiFromPitchClassOctave('A', 4)).toBe(69);
  });

  it('filters pitches by scale and range', () => {
    const pitches = pitchesInScaleAndRange('C', 'major', { min: 60, max: 72 });
    expect(pitches).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
  });

  it('returns an empty collection when the range excludes the scale', () => {
    // Between C4 (60) and D4 (62) exclusive of scale members for C# major in a tiny window
    // that only includes non-scale tones for C major? Use a range with no C-major tones:
    expect(pitchesInScaleAndRange('C', 'major', { min: 61, max: 61 })).toEqual([]);
  });

  it('round-trips pitch class from MIDI', () => {
    expect(pitchClassFromMidi(60)).toBe('C');
    expect(pitchClassFromMidi(61)).toBe('C#');
    expect(pitchClassFromMidi(69)).toBe('A');
  });
});
