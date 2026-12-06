import { describe, expect, it } from 'vitest';
import { A4_HZ, A4_MIDI, midiToFrequency, midiToNoteName } from './pitch.ts';

describe('midiToFrequency', () => {
  it('maps A4 (MIDI 69) to 440 Hz', () => {
    expect(midiToFrequency(A4_MIDI)).toBeCloseTo(A4_HZ);
  });

  it('maps C4 (MIDI 60) to approximately 261.63 Hz', () => {
    expect(midiToFrequency(60)).toBeCloseTo(261.6255, 3);
  });

  it('doubles frequency for one octave up', () => {
    expect(midiToFrequency(81)).toBeCloseTo(A4_HZ * 2);
  });
});

describe('midiToNoteName', () => {
  it('formats common pitches with octave', () => {
    expect(midiToNoteName(60)).toBe('C4');
    expect(midiToNoteName(69)).toBe('A4');
    expect(midiToNoteName(61)).toBe('C#4');
  });

  it('handles low and high extremes', () => {
    expect(midiToNoteName(0)).toBe('C-1');
    expect(midiToNoteName(127)).toBe('G9');
  });
});
