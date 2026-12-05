import {
  SUPPORTED_TIME_SIGNATURE_DENOMINATORS,
  TICKS_PER_WHOLE,
} from './constants.ts';
import type { TimeSignature, TimeSignatureDenominator } from './types.ts';

export function isSupportedDenominator(
  denominator: number,
): denominator is TimeSignatureDenominator {
  return (SUPPORTED_TIME_SIGNATURE_DENOMINATORS as readonly number[]).includes(denominator);
}

/**
 * Measure capacity in ticks for a structured time signature.
 * One beat unit equals TICKS_PER_WHOLE / denominator.
 */
export function measureCapacityTicks(timeSignature: TimeSignature): number {
  const beatTicks = TICKS_PER_WHOLE / timeSignature.denominator;
  return timeSignature.numerator * beatTicks;
}
