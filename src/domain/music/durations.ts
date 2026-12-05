import {
  DEFAULT_RHYTHMIC_WEIGHT,
  DOTTED_FROM_UNDOTTED,
  NOTE_VALUE_TICKS,
  UNDOTTED_NOTE_VALUES,
} from './constants.ts';
import type {
  NoteValue,
  RhythmGenerationConfig,
  RhythmicCandidate,
  UndottedNoteValue,
} from './types.ts';

export function ticksFor(noteValue: NoteValue): number {
  return NOTE_VALUE_TICKS[noteValue];
}

export function isUndottedNoteValue(value: string): value is UndottedNoteValue {
  return (UNDOTTED_NOTE_VALUES as readonly string[]).includes(value);
}

/**
 * Deduplicate allowed undotted note values while preserving first-seen order.
 * Duplicates must not inflate rhythmic probabilities.
 */
export function dedupeAllowedNoteValues(
  allowedNoteValues: readonly UndottedNoteValue[],
): UndottedNoteValue[] {
  const seen = new Set<UndottedNoteValue>();
  const unique: UndottedNoteValue[] = [];

  for (const value of allowedNoteValues) {
    if (seen.has(value)) {
      continue;
    }
    seen.add(value);
    unique.push(value);
  }

  return unique;
}

function resolveWeight(
  value: UndottedNoteValue,
  weights: RhythmGenerationConfig['weights'],
): number {
  const explicit = weights?.[value];
  return explicit === undefined ? DEFAULT_RHYTHMIC_WEIGHT : explicit;
}

/**
 * Expand undotted allowed values into rhythmic candidates.
 * Dotted variants inherit the weight of their undotted counterpart when enabled.
 * Candidates with non-positive weight are omitted (zero disables).
 */
export function expandRhythmicCandidates(
  rhythm: RhythmGenerationConfig,
): RhythmicCandidate[] {
  const uniqueValues = dedupeAllowedNoteValues(rhythm.allowedNoteValues);
  const candidates: RhythmicCandidate[] = [];

  for (const undotted of uniqueValues) {
    const weight = resolveWeight(undotted, rhythm.weights);
    if (weight <= 0) {
      continue;
    }

    candidates.push({
      noteValue: undotted,
      durationTicks: ticksFor(undotted),
      weight,
    });

    if (rhythm.allowDottedNotes) {
      const dotted = DOTTED_FROM_UNDOTTED[undotted];
      candidates.push({
        noteValue: dotted,
        durationTicks: ticksFor(dotted),
        weight,
      });
    }
  }

  return candidates;
}
