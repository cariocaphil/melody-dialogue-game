export type PlaybackStatus = 'idle' | 'initializing' | 'playing' | 'completed' | 'error';

export type MelodyPlayerCallbacks = {
  /** Invoked after audio is ready and events are scheduled on the Transport. */
  onStarted?: () => void;
  /** Invoked (via Tone.Draw) when a flattened melodic event begins. */
  onEventStart?: (eventIndex: number) => void;
  /** Invoked (via Tone.Draw) when playback reaches the end of the melody. */
  onComplete?: () => void;
  /** Invoked when audio initialization, scheduling, or a scheduled callback fails. */
  onError?: (error: Error) => void;
};
