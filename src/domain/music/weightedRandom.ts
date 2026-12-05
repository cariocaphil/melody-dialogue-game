import type { RandomSource } from './random.ts';

export type WeightedItem<T> = {
  item: T;
  weight: number;
};

/**
 * Select one item by relative positive weights.
 * Weights are relative probabilities among the provided candidates, not global percentages.
 */
export function pickWeighted<T>(
  items: readonly WeightedItem<T>[],
  random: RandomSource,
): T {
  if (items.length === 0) {
    throw new Error('pickWeighted requires at least one item');
  }

  let totalWeight = 0;
  for (const entry of items) {
    if (!(entry.weight > 0) || !Number.isFinite(entry.weight)) {
      throw new Error('pickWeighted requires finite positive weights');
    }
    totalWeight += entry.weight;
  }

  let threshold = random.next() * totalWeight;
  for (const entry of items) {
    threshold -= entry.weight;
    if (threshold < 0) {
      return entry.item;
    }
  }

  const last = items[items.length - 1];
  if (last === undefined) {
    throw new Error('pickWeighted unexpectedly empty after validation');
  }
  return last.item;
}
