import type { MelodyGenerationConfig } from './types.ts';

/** Default configuration used by the home-page melody playback demo. */
export const DEFAULT_DEMO_MELODY_CONFIG: MelodyGenerationConfig = {
  numberOfBars: 6,
  timeSignature: { numerator: 4, denominator: 4 },
  root: 'C',
  scale: 'major',
  pitchRange: { min: 60, max: 84 },
  tempoBpm: 100,
  restProbability: 0.1,
  rhythm: {
    allowedNoteValues: ['whole', 'half', 'quarter', 'eighth', 'sixteenth'],
    allowDottedNotes: true,
    weights: {
      whole: 5,
      half: 15,
      quarter: 35,
      eighth: 30,
      sixteenth: 15,
    },
  },
};
