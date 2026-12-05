import { MusicDomainError } from './errors.ts';
import { pickWeighted } from './weightedRandom.ts';
import type { RandomSource } from './random.ts';
import type { RhythmicCandidate } from './types.ts';

/**
 * Precomputed reachability table for filling a measure with a fixed set of durations.
 * Built once per generation and reused for every measure.
 */
export type RhythmReachability = {
  capacityTicks: number;
  /** canFill[r] is true iff remaining duration r can be filled exactly. */
  canFill: ReadonlyArray<boolean>;
  uniqueDurations: readonly number[];
};

/**
 * Dynamic-programming reachability over discrete tick durations.
 * canFill[0] is always true; canFill[n] is true if some multiset of durations sums to n.
 */
export function buildRhythmReachability(
  capacityTicks: number,
  candidates: readonly RhythmicCandidate[],
): RhythmReachability {
  if (!Number.isInteger(capacityTicks) || capacityTicks <= 0) {
    throw new MusicDomainError(
      'IMPOSSIBLE_MEASURE_FILL',
      `Measure capacity must be a positive integer, received ${capacityTicks}.`,
    );
  }

  const uniqueDurations = [
    ...new Set(
      candidates
        .filter((candidate) => candidate.weight > 0 && candidate.durationTicks > 0)
        .map((candidate) => candidate.durationTicks),
    ),
  ].sort((a, b) => a - b);

  const canFill = new Array<boolean>(capacityTicks + 1).fill(false);
  canFill[0] = true;

  for (let remaining = 0; remaining <= capacityTicks; remaining += 1) {
    if (!canFill[remaining]) {
      continue;
    }
    for (const duration of uniqueDurations) {
      const next = remaining + duration;
      if (next <= capacityTicks) {
        canFill[next] = true;
      }
    }
  }

  return { capacityTicks, canFill, uniqueDurations };
}

export function assertMeasureFillable(reachability: RhythmReachability): void {
  if (!reachability.canFill[reachability.capacityTicks]) {
    throw new MusicDomainError(
      'IMPOSSIBLE_MEASURE_FILL',
      'The configured rhythmic values cannot fill a complete measure exactly.',
    );
  }
}

function feasibleCandidates(
  candidates: readonly RhythmicCandidate[],
  remainingTicks: number,
  reachability: RhythmReachability,
): RhythmicCandidate[] {
  return candidates.filter((candidate) => {
    // Non-positive durations must be excluded so the fill loop always makes progress.
    if (
      candidate.weight <= 0 ||
      candidate.durationTicks <= 0 ||
      candidate.durationTicks > remainingTicks
    ) {
      return false;
    }
    const after = remainingTicks - candidate.durationTicks;
    return reachability.canFill[after] === true;
  });
}

/**
 * Fill one measure exactly using weighted random selection among reachable candidates.
 * Never introduces disallowed note values.
 */
export function fillMeasureDurations(
  candidates: readonly RhythmicCandidate[],
  reachability: RhythmReachability,
  random: RandomSource,
): RhythmicCandidate[] {
  assertMeasureFillable(reachability);

  const selected: RhythmicCandidate[] = [];
  let remaining = reachability.capacityTicks;

  while (remaining > 0) {
    const feasible = feasibleCandidates(candidates, remaining, reachability);
    if (feasible.length === 0) {
      throw new MusicDomainError(
        'IMPOSSIBLE_MEASURE_FILL',
        `No feasible rhythmic candidate for remaining ${remaining} ticks.`,
      );
    }

    const chosen = pickWeighted(
      feasible.map((candidate) => ({ item: candidate, weight: candidate.weight })),
      random,
    );

    selected.push(chosen);
    remaining -= chosen.durationTicks;
  }

  return selected;
}
