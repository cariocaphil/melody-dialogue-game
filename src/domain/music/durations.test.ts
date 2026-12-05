import { describe, expect, it } from 'vitest';
import {
  NOTE_VALUE_TICKS,
  TICKS_PER_DOTTED_EIGHTH,
  TICKS_PER_DOTTED_HALF,
  TICKS_PER_DOTTED_QUARTER,
  TICKS_PER_DOTTED_SIXTEENTH,
  TICKS_PER_DOTTED_WHOLE,
  TICKS_PER_EIGHTH,
  TICKS_PER_HALF,
  TICKS_PER_QUARTER,
  TICKS_PER_SIXTEENTH,
  TICKS_PER_WHOLE,
} from './constants.ts';
import {
  dedupeAllowedNoteValues,
  expandRhythmicCandidates,
  ticksFor,
} from './durations.ts';

describe('durations', () => {
  it('maps undotted note values to the documented tick counts', () => {
    expect(ticksFor('whole')).toBe(1920);
    expect(ticksFor('half')).toBe(960);
    expect(ticksFor('quarter')).toBe(480);
    expect(ticksFor('eighth')).toBe(240);
    expect(ticksFor('sixteenth')).toBe(120);
  });

  it('maps dotted note values to 1.5× their undotted counterparts', () => {
    expect(ticksFor('dottedWhole')).toBe(TICKS_PER_DOTTED_WHOLE);
    expect(ticksFor('dottedHalf')).toBe(TICKS_PER_DOTTED_HALF);
    expect(ticksFor('dottedQuarter')).toBe(TICKS_PER_DOTTED_QUARTER);
    expect(ticksFor('dottedEighth')).toBe(TICKS_PER_DOTTED_EIGHTH);
    expect(ticksFor('dottedSixteenth')).toBe(TICKS_PER_DOTTED_SIXTEENTH);

    expect(TICKS_PER_DOTTED_WHOLE).toBe((TICKS_PER_WHOLE * 3) / 2);
    expect(TICKS_PER_DOTTED_HALF).toBe((TICKS_PER_HALF * 3) / 2);
    expect(TICKS_PER_DOTTED_QUARTER).toBe((TICKS_PER_QUARTER * 3) / 2);
    expect(TICKS_PER_DOTTED_EIGHTH).toBe((TICKS_PER_EIGHTH * 3) / 2);
    expect(TICKS_PER_DOTTED_SIXTEENTH).toBe((TICKS_PER_SIXTEENTH * 3) / 2);
  });

  it('keeps NOTE_VALUE_TICKS consistent with ticksFor', () => {
    for (const [noteValue, ticks] of Object.entries(NOTE_VALUE_TICKS)) {
      expect(ticksFor(noteValue as keyof typeof NOTE_VALUE_TICKS)).toBe(ticks);
    }
  });

  it('deduplicates allowed note values while preserving order', () => {
    expect(
      dedupeAllowedNoteValues(['quarter', 'eighth', 'quarter', 'half', 'eighth']),
    ).toEqual(['quarter', 'eighth', 'half']);
  });

  it('defaults unspecified rhythmic weights to 1', () => {
    const candidates = expandRhythmicCandidates({
      allowedNoteValues: ['quarter', 'eighth'],
      allowDottedNotes: false,
      restProbability: 0,
    });

    expect(candidates).toEqual([
      { noteValue: 'quarter', durationTicks: 480, weight: 1 },
      { noteValue: 'eighth', durationTicks: 240, weight: 1 },
    ]);
  });

  it('inherits undotted weights for dotted variants', () => {
    const candidates = expandRhythmicCandidates({
      allowedNoteValues: ['quarter'],
      allowDottedNotes: true,
      weights: { quarter: 7 },
      restProbability: 0,
    });

    expect(candidates).toEqual([
      { noteValue: 'quarter', durationTicks: 480, weight: 7 },
      { noteValue: 'dottedQuarter', durationTicks: 720, weight: 7 },
    ]);
  });

  it('omits zero-weighted candidates and does not inflate duplicates', () => {
    const candidates = expandRhythmicCandidates({
      allowedNoteValues: ['quarter', 'quarter', 'eighth'],
      allowDottedNotes: false,
      weights: { quarter: 0, eighth: 3 },
      restProbability: 0,
    });

    expect(candidates).toEqual([{ noteValue: 'eighth', durationTicks: 240, weight: 3 }]);
  });
});
