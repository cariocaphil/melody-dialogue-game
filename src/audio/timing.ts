import { TICKS_PER_QUARTER } from '../domain/music/constants.ts';
import { melodyDurationTicks } from '../domain/music/melodyGenerator.ts';
import type { MelodicEvent, Melody } from '../domain/music/types.ts';

export type FlattenedMelodyEvent = {
  index: number;
  startTick: number;
  event: MelodicEvent;
};

/** Seconds per tick at the given quarter-note BPM. */
export function secondsPerTick(tempoBpm: number): number {
  return 60 / (tempoBpm * TICKS_PER_QUARTER);
}

/** Convert a tick duration or offset into seconds at the given tempo. */
export function ticksToSeconds(ticks: number, tempoBpm: number): number {
  return ticks * secondsPerTick(tempoBpm);
}

/** Total playback length of a melody in seconds. */
export function melodyDurationSeconds(melody: Melody): number {
  return ticksToSeconds(melodyDurationTicks(melody), melody.tempoBpm);
}

/**
 * Flatten measures into a single timeline of events with absolute start ticks.
 * Event indices are stable for highlighting during playback.
 */
export function flattenMelodyEvents(melody: Melody): FlattenedMelodyEvent[] {
  const flattened: FlattenedMelodyEvent[] = [];
  let startTick = 0;
  let index = 0;

  for (const measure of melody.measures) {
    for (const event of measure.events) {
      flattened.push({ index, startTick, event });
      startTick += event.durationTicks;
      index += 1;
    }
  }

  return flattened;
}
