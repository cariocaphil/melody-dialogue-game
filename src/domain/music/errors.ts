export type MusicDomainErrorCode =
  | 'INVALID_BAR_COUNT'
  | 'INVALID_TIME_SIGNATURE'
  | 'UNSUPPORTED_TIME_SIGNATURE_DENOMINATOR'
  | 'INVALID_TEMPO'
  | 'INVALID_PITCH_RANGE'
  | 'EMPTY_PITCH_COLLECTION'
  | 'EMPTY_RHYTHM_CONFIGURATION'
  | 'INVALID_RHYTHMIC_WEIGHT'
  | 'NO_FEASIBLE_DURATIONS'
  | 'IMPOSSIBLE_MEASURE_FILL'
  | 'INVALID_REST_PROBABILITY'
  | 'INVALID_SEED'
  | 'INVALID_SCALE'
  | 'INVALID_ROOT'
  | 'INVALID_ALLOWED_NOTE_VALUE'
  | 'CONFIGURATION_LIMIT_EXCEEDED'
  /** Broken internal invariant or misuse of a low-level helper (not a config validation failure). */
  | 'INTERNAL_INVARIANT';

export class MusicDomainError extends Error {
  readonly code: MusicDomainErrorCode;

  constructor(code: MusicDomainErrorCode, message: string) {
    super(message);
    this.name = 'MusicDomainError';
    this.code = code;
  }
}

/** Throw a domain error for violated internal invariants or invalid helper preconditions. */
export function invariantError(message: string): MusicDomainError {
  return new MusicDomainError('INTERNAL_INVARIANT', message);
}
