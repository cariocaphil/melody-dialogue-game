import { useCallback, useEffect, useRef, useState } from 'react';
import { MelodyPlayer } from '../audio/MelodyPlayer.ts';
import type { PlaybackStatus } from '../audio/types.ts';
import type { Melody } from '../domain/music/types.ts';

export type MelodyPlayerLike = {
  play(
    melody: Melody,
    callbacks?: {
      onStarted?: () => void;
      onEventStart?: (eventIndex: number) => void;
      onComplete?: () => void;
      onError?: (error: Error) => void;
    },
  ): Promise<void>;
  stop(): void;
  dispose(): void;
};

export type UseMelodyPlaybackOptions = {
  /** Optional factory for tests; defaults to constructing a Tone-backed MelodyPlayer. */
  createPlayer?: () => MelodyPlayerLike;
};

export type UseMelodyPlaybackResult = {
  status: PlaybackStatus;
  activeEventIndex: number | null;
  error: string | null;
  melody: Melody | null;
  setMelody: (melody: Melody | null) => void;
  play: () => Promise<void>;
  stop: () => void;
  replay: () => Promise<void>;
};

/**
 * React lifecycle bridge for MelodyPlayer.
 *
 * StrictMode: the effect creates a player on mount and disposes it on cleanup.
 * A remount constructs a fresh player so double-invoke does not reuse disposed instances.
 */
export function useMelodyPlayback(
  options: UseMelodyPlaybackOptions = {},
): UseMelodyPlaybackResult {
  const playerRef = useRef<MelodyPlayerLike | null>(null);
  const melodyRef = useRef<Melody | null>(null);
  const playGenerationRef = useRef(0);

  const [status, setStatus] = useState<PlaybackStatus>('idle');
  const [activeEventIndex, setActiveEventIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [melody, setMelodyState] = useState<Melody | null>(null);

  useEffect(() => {
    const create = options.createPlayer ?? (() => new MelodyPlayer());
    const player = create();
    playerRef.current = player;

    return () => {
      playGenerationRef.current += 1;
      player.stop();
      player.dispose();
      if (playerRef.current === player) {
        playerRef.current = null;
      }
    };
  }, [options.createPlayer]);

  const setMelody = useCallback((next: Melody | null) => {
    playGenerationRef.current += 1;
    playerRef.current?.stop();
    melodyRef.current = next;
    setMelodyState(next);
    setActiveEventIndex(null);
    setError(null);
    setStatus('idle');
  }, []);

  const stop = useCallback(() => {
    playGenerationRef.current += 1;
    playerRef.current?.stop();
    setActiveEventIndex(null);
    setError(null);
    setStatus((current) => (current === 'idle' ? current : 'idle'));
  }, []);

  const playCurrent = useCallback(async () => {
    const player = playerRef.current;
    const currentMelody = melodyRef.current;
    if (player === null || currentMelody === null) {
      return;
    }

    const generation = playGenerationRef.current + 1;
    playGenerationRef.current = generation;

    player.stop();
    setActiveEventIndex(null);
    setError(null);
    setStatus('initializing');

    await player.play(currentMelody, {
      onStarted: () => {
        if (playGenerationRef.current !== generation) {
          return;
        }
        setStatus('playing');
      },
      onEventStart: (eventIndex) => {
        if (playGenerationRef.current !== generation) {
          return;
        }
        setActiveEventIndex(eventIndex);
        setStatus('playing');
      },
      onComplete: () => {
        if (playGenerationRef.current !== generation) {
          return;
        }
        setActiveEventIndex(null);
        setStatus('completed');
      },
      onError: (playbackError) => {
        if (playGenerationRef.current !== generation) {
          return;
        }
        setActiveEventIndex(null);
        setError(playbackError.message);
        setStatus('error');
      },
    });
  }, []);

  const play = useCallback(async () => {
    await playCurrent();
  }, [playCurrent]);

  const replay = useCallback(async () => {
    await playCurrent();
  }, [playCurrent]);

  return {
    status,
    activeEventIndex,
    error,
    melody,
    setMelody,
    play,
    stop,
    replay,
  };
}
