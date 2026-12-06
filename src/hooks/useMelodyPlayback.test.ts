import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TICKS_PER_QUARTER } from '../domain/music/constants.ts';
import type { Melody } from '../domain/music/types.ts';
import { useMelodyPlayback, type MelodyPlayerLike } from './useMelodyPlayback.ts';

function sampleMelody(midi = 60): Melody {
  return {
    tempoBpm: 100,
    timeSignature: { numerator: 4, denominator: 4 },
    key: { root: 'C', scale: 'major' },
    measures: [
      {
        events: [
          { kind: 'note', midi, durationTicks: TICKS_PER_QUARTER, noteValue: 'quarter' },
          { kind: 'rest', durationTicks: TICKS_PER_QUARTER, noteValue: 'quarter' },
        ],
      },
    ],
  };
}

type DeferredVoid = {
  promise: Promise<void>;
  resolve: () => void;
  reject: (reason?: unknown) => void;
};

function createDeferred(): DeferredVoid {
  let resolve!: () => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = () => {
      res();
    };
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createMockPlayer() {
  const playCalls: Array<{
    melody: Melody;
    callbacks: {
      onStarted?: () => void;
      onEventStart?: (eventIndex: number) => void;
      onComplete?: () => void;
      onError?: (error: Error) => void;
    };
    deferred: DeferredVoid;
  }> = [];

  const player: MelodyPlayerLike = {
    play: vi.fn(async (melody, callbacks = {}) => {
      const deferred = createDeferred();
      playCalls.push({ melody, callbacks, deferred });
      await deferred.promise;
    }),
    stop: vi.fn(),
    dispose: vi.fn(),
  };

  return { player, playCalls };
}

describe('useMelodyPlayback', () => {
  it('creates a player on mount and disposes it on unmount (StrictMode-safe)', () => {
    const { player } = createMockPlayer();
    const createPlayer = vi.fn(() => player);

    const { unmount } = renderHook(() => useMelodyPlayback({ createPlayer }));
    expect(createPlayer).toHaveBeenCalled();

    unmount();
    expect(player.stop).toHaveBeenCalled();
    expect(player.dispose).toHaveBeenCalled();
  });

  it('remount creates a fresh player after dispose', () => {
    const first = createMockPlayer();
    const second = createMockPlayer();
    const createPlayer = vi
      .fn()
      .mockImplementationOnce(() => first.player)
      .mockImplementationOnce(() => second.player);

    const { unmount } = renderHook(() => useMelodyPlayback({ createPlayer }));
    unmount();

    const remounted = renderHook(() => useMelodyPlayback({ createPlayer }));
    expect(createPlayer).toHaveBeenCalledTimes(2);
    expect(first.player.dispose).toHaveBeenCalled();
    remounted.unmount();
    expect(second.player.dispose).toHaveBeenCalled();
  });

  it('transitions initializing → playing → completed and clears active note', async () => {
    const { player, playCalls } = createMockPlayer();
    const createPlayer = vi.fn(() => player);
    const { result } = renderHook(() => useMelodyPlayback({ createPlayer }));

    act(() => {
      result.current.setMelody(sampleMelody());
    });

    let playPromise: Promise<void> = Promise.resolve();
    act(() => {
      playPromise = result.current.play();
    });

    expect(result.current.status).toBe('initializing');

    await act(async () => {
      playCalls[0]?.callbacks.onStarted?.();
    });
    expect(result.current.status).toBe('playing');

    await act(async () => {
      playCalls[0]?.callbacks.onEventStart?.(0);
    });
    expect(result.current.activeEventIndex).toBe(0);

    await act(async () => {
      playCalls[0]?.callbacks.onComplete?.();
      playCalls[0]?.deferred.resolve();
      await playPromise;
    });

    expect(result.current.status).toBe('completed');
    expect(result.current.activeEventIndex).toBeNull();
  });

  it('invalidates replay when setMelody replaces the displayed melody', async () => {
    const { player, playCalls } = createMockPlayer();
    const createPlayer = vi.fn(() => player);
    const { result } = renderHook(() => useMelodyPlayback({ createPlayer }));

    const first = sampleMelody(60);
    const second = sampleMelody(67);

    act(() => {
      result.current.setMelody(first);
    });

    act(() => {
      void result.current.play();
    });
    await act(async () => {
      playCalls[0]?.callbacks.onStarted?.();
      playCalls[0]?.deferred.resolve();
    });

    act(() => {
      result.current.setMelody(second);
    });

    expect(result.current.melody).toBe(second);
    expect(result.current.status).toBe('idle');
    expect(player.stop).toHaveBeenCalled();

    act(() => {
      void result.current.replay();
    });

    await waitFor(() => {
      expect(playCalls.length).toBeGreaterThanOrEqual(2);
    });
    expect(playCalls[1]?.melody).toBe(second);
    expect(playCalls[1]?.melody).not.toBe(first);
  });

  it('ignores stale callbacks after stop during pending play', async () => {
    const { player, playCalls } = createMockPlayer();
    const createPlayer = vi.fn(() => player);
    const { result } = renderHook(() => useMelodyPlayback({ createPlayer }));

    act(() => {
      result.current.setMelody(sampleMelody());
    });

    act(() => {
      void result.current.play();
    });
    expect(result.current.status).toBe('initializing');

    act(() => {
      result.current.stop();
    });
    expect(result.current.status).toBe('idle');

    await act(async () => {
      playCalls[0]?.callbacks.onStarted?.();
      playCalls[0]?.callbacks.onEventStart?.(0);
      playCalls[0]?.callbacks.onComplete?.();
      playCalls[0]?.deferred.resolve();
    });

    expect(result.current.status).toBe('idle');
    expect(result.current.activeEventIndex).toBeNull();
  });

  it('ignores stale callbacks after unmount during pending play', async () => {
    const { player, playCalls } = createMockPlayer();
    const createPlayer = vi.fn(() => player);
    const { result, unmount } = renderHook(() => useMelodyPlayback({ createPlayer }));

    act(() => {
      result.current.setMelody(sampleMelody());
    });
    act(() => {
      void result.current.play();
    });

    unmount();
    expect(player.dispose).toHaveBeenCalled();

    await act(async () => {
      playCalls[0]?.callbacks.onStarted?.();
      playCalls[0]?.callbacks.onEventStart?.(1);
      playCalls[0]?.callbacks.onComplete?.();
      playCalls[0]?.deferred.resolve();
    });

    // No throw; generation guard swallowed updates after unmount.
    expect(player.stop).toHaveBeenCalled();
  });

  it('surfaces playback errors', async () => {
    const { player, playCalls } = createMockPlayer();
    const createPlayer = vi.fn(() => player);
    const { result } = renderHook(() => useMelodyPlayback({ createPlayer }));

    act(() => {
      result.current.setMelody(sampleMelody());
    });
    act(() => {
      void result.current.play();
    });

    await act(async () => {
      playCalls[0]?.callbacks.onError?.(new Error('init failed'));
      playCalls[0]?.deferred.resolve();
    });

    expect(result.current.status).toBe('error');
    expect(result.current.error).toBe('init failed');
  });

  it('does not play when no melody is set', async () => {
    const { player } = createMockPlayer();
    const createPlayer = vi.fn(() => player);
    const { result } = renderHook(() => useMelodyPlayback({ createPlayer }));

    await act(async () => {
      await result.current.play();
      await result.current.replay();
    });

    expect(player.play).not.toHaveBeenCalled();
  });
});
