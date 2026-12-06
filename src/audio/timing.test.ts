import { describe, expect, it } from 'vitest';
import { TICKS_PER_QUARTER } from '../domain/music/constants.ts';
import type { Melody } from '../domain/music/types.ts';
import {
  flattenMelodyEvents,
  melodyDurationSeconds,
  secondsPerTick,
  ticksToSeconds,
} from './timing.ts';

function melodyFixture(overrides?: Partial<Melody>): Melody {
  return {
    tempoBpm: 120,
    timeSignature: { numerator: 4, denominator: 4 },
    key: { root: 'C', scale: 'major' },
    measures: [
      {
        events: [
          { kind: 'note', midi: 60, durationTicks: TICKS_PER_QUARTER, noteValue: 'quarter' },
          { kind: 'rest', durationTicks: TICKS_PER_QUARTER / 2, noteValue: 'eighth' },
          {
            kind: 'note',
            midi: 64,
            durationTicks: (TICKS_PER_QUARTER * 3) / 2,
            noteValue: 'dottedQuarter',
          },
        ],
      },
    ],
    ...overrides,
  };
}

describe('secondsPerTick / ticksToSeconds', () => {
  it('converts ticks to seconds at 60 BPM (one tick-second relation)', () => {
    // At 60 BPM, one quarter note = 1 second = 480 ticks.
    expect(secondsPerTick(60)).toBeCloseTo(1 / TICKS_PER_QUARTER);
    expect(ticksToSeconds(TICKS_PER_QUARTER, 60)).toBeCloseTo(1);
  });

  it('converts ticks to seconds at 120 BPM', () => {
    expect(ticksToSeconds(TICKS_PER_QUARTER, 120)).toBeCloseTo(0.5);
    expect(ticksToSeconds(TICKS_PER_QUARTER / 2, 120)).toBeCloseTo(0.25);
    expect(ticksToSeconds(TICKS_PER_QUARTER / 4, 120)).toBeCloseTo(0.125);
  });

  it('handles dotted quarter durations', () => {
    const dottedQuarterTicks = (TICKS_PER_QUARTER * 3) / 2;
    expect(ticksToSeconds(dottedQuarterTicks, 60)).toBeCloseTo(1.5);
    expect(ticksToSeconds(dottedQuarterTicks, 120)).toBeCloseTo(0.75);
  });
});

describe('flattenMelodyEvents', () => {
  it('assigns sequential indices and accumulating start ticks across rests', () => {
    const flattened = flattenMelodyEvents(melodyFixture());

    expect(flattened).toHaveLength(3);
    expect(flattened[0]).toMatchObject({ index: 0, startTick: 0 });
    expect(flattened[1]).toMatchObject({
      index: 1,
      startTick: TICKS_PER_QUARTER,
      event: { kind: 'rest' },
    });
    expect(flattened[2]).toMatchObject({
      index: 2,
      startTick: TICKS_PER_QUARTER + TICKS_PER_QUARTER / 2,
    });
  });

  it('flattens multiple measures in order', () => {
    const melody = melodyFixture({
      measures: [
        {
          events: [
            { kind: 'note', midi: 60, durationTicks: TICKS_PER_QUARTER, noteValue: 'quarter' },
          ],
        },
        {
          events: [
            { kind: 'note', midi: 62, durationTicks: TICKS_PER_QUARTER, noteValue: 'quarter' },
          ],
        },
      ],
    });

    const flattened = flattenMelodyEvents(melody);
    expect(flattened.map((entry) => entry.index)).toEqual([0, 1]);
    expect(flattened[1]?.startTick).toBe(TICKS_PER_QUARTER);
  });
});

describe('melodyDurationSeconds', () => {
  it('sums all event durations including rests', () => {
    // quarter + eighth + dotted quarter = 480 + 240 + 720 = 1440 ticks
    // at 120 BPM: 1440 / 480 * 0.5 = 1.5 seconds
    expect(melodyDurationSeconds(melodyFixture())).toBeCloseTo(1.5);
  });

  it('scales with tempo', () => {
    expect(melodyDurationSeconds(melodyFixture({ tempoBpm: 60 }))).toBeCloseTo(3);
  });
});
