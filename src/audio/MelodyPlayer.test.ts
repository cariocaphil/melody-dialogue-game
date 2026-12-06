import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TICKS_PER_QUARTER } from '../domain/music/constants.ts';
import type { Melody } from '../domain/music/types.ts';

const {
  mockStart,
  mockClear,
  mockCancel,
  mockScheduleOnce,
  mockTransportStop,
  mockTransportStart,
  mockDrawSchedule,
  mockDrawCancel,
  mockTriggerAttackRelease,
  mockTriggerRelease,
  mockSynthDispose,
  mockToDestination,
  mockSynthConstructor,
  scheduledCallbacks,
  drawCallbacks,
} = vi.hoisted(() => {
  const scheduled: Array<{ id: number; time: number; callback: (time: number) => void }> = [];
  const draws: Array<{ time: number; callback: () => void }> = [];
  let nextId = 1;

  return {
    scheduledCallbacks: scheduled,
    drawCallbacks: draws,
    mockClear: vi.fn((eventId: number) => {
      const index = scheduled.findIndex((entry) => entry.id === eventId);
      if (index >= 0) {
        scheduled.splice(index, 1);
      }
    }),
    mockCancel: vi.fn(),
    mockScheduleOnce: vi.fn((callback: (time: number) => void, time: number) => {
      const id = nextId;
      nextId += 1;
      scheduled.push({ id, time, callback });
      return id;
    }),
    mockTransportStop: vi.fn(),
    mockTransportStart: vi.fn(),
    mockDrawSchedule: vi.fn((callback: () => void, time: number) => {
      draws.push({ time, callback });
    }),
    mockDrawCancel: vi.fn(),
    mockTriggerAttackRelease: vi.fn(),
    mockTriggerRelease: vi.fn(),
    mockSynthDispose: vi.fn(),
    mockToDestination: vi.fn(function toDestination(this: unknown) {
      return this;
    }),
    mockSynthConstructor: vi.fn(),
    mockStart: vi.fn((): Promise<void> => Promise.resolve()),
  };
});

vi.mock('tone', () => {
  class MockSynth {
    triggerAttackRelease = mockTriggerAttackRelease;
    triggerRelease = mockTriggerRelease;
    dispose = mockSynthDispose;
    toDestination = mockToDestination;

    constructor(...args: unknown[]) {
      mockSynthConstructor(...args);
    }
  }

  const transport = {
    state: 'stopped' as string,
    position: 0 as number | string,
    scheduleOnce: mockScheduleOnce,
    clear: mockClear,
    cancel: mockCancel,
    start: mockTransportStart,
    stop: mockTransportStop,
  };

  const draw = {
    schedule: mockDrawSchedule,
    cancel: mockDrawCancel,
  };

  return {
    start: mockStart,
    getTransport: () => transport,
    getDraw: () => draw,
    Synth: MockSynth,
  };
});

import { MelodyPlayer } from './MelodyPlayer.ts';

function shortMelody(): Melody {
  return {
    tempoBpm: 60,
    timeSignature: { numerator: 4, denominator: 4 },
    key: { root: 'C', scale: 'major' },
    measures: [
      {
        events: [
          { kind: 'note', midi: 60, durationTicks: TICKS_PER_QUARTER, noteValue: 'quarter' },
          { kind: 'rest', durationTicks: TICKS_PER_QUARTER, noteValue: 'quarter' },
          { kind: 'note', midi: 64, durationTicks: TICKS_PER_QUARTER, noteValue: 'quarter' },
        ],
      },
    ],
  };
}

function fireTransportAt(time: number, audioTime = time): void {
  const due = scheduledCallbacks
    .filter((entry) => entry.time === time)
    .map((entry) => entry.callback);
  for (const callback of due) {
    callback(audioTime);
  }
}

function fireDrawAt(time: number): void {
  const due = drawCallbacks.filter((entry) => entry.time === time).map((entry) => entry.callback);
  for (const callback of due) {
    callback();
  }
}

describe('MelodyPlayer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    scheduledCallbacks.length = 0;
    drawCallbacks.length = 0;
    mockStart.mockImplementation((): Promise<void> => Promise.resolve());
    mockTriggerAttackRelease.mockReset();
    mockTriggerAttackRelease.mockImplementation(() => undefined);
  });

  it('schedules notes and rests in order and reports completion via Draw', async () => {
    const player = new MelodyPlayer();
    const onEventStart = vi.fn();
    const onComplete = vi.fn();
    const onStarted = vi.fn();

    await player.play(shortMelody(), { onEventStart, onComplete, onStarted });

    expect(mockStart).toHaveBeenCalledOnce();
    expect(onStarted).toHaveBeenCalledOnce();
    expect(mockTransportStart).toHaveBeenCalledOnce();
    // 3 events + 1 completion
    expect(mockScheduleOnce).toHaveBeenCalledTimes(4);
    expect(scheduledCallbacks.map((entry) => entry.time)).toEqual([0, 1, 2, 3]);

    fireTransportAt(0, 10);
    expect(mockTriggerAttackRelease).toHaveBeenCalledWith(
      expect.any(Number),
      1,
      10,
    );
    expect(mockDrawSchedule).toHaveBeenCalled();
    fireDrawAt(10);
    expect(onEventStart).toHaveBeenCalledWith(0);

    fireTransportAt(1, 11);
    // Rest: no additional attack
    expect(mockTriggerAttackRelease).toHaveBeenCalledTimes(1);
    fireDrawAt(11);
    expect(onEventStart).toHaveBeenCalledWith(1);

    fireTransportAt(2, 12);
    expect(mockTriggerAttackRelease).toHaveBeenCalledTimes(2);
    fireDrawAt(12);
    expect(onEventStart).toHaveBeenCalledWith(2);

    fireTransportAt(3, 13);
    fireDrawAt(13);
    expect(onComplete).toHaveBeenCalledOnce();

    player.dispose();
  });

  it('clears owned Transport IDs and disposes the synth on stop (never transport.cancel)', async () => {
    const player = new MelodyPlayer();
    await player.play(shortMelody());
    const ownedIds = scheduledCallbacks.map((entry) => entry.id);

    player.stop();

    expect(mockCancel).not.toHaveBeenCalled();
    for (const id of ownedIds) {
      expect(mockClear).toHaveBeenCalledWith(id);
    }
    expect(mockSynthDispose).toHaveBeenCalledOnce();
    expect(mockTriggerRelease).not.toHaveBeenCalled();
    expect(mockTransportStop).toHaveBeenCalled();
    expect(mockDrawCancel).toHaveBeenCalledWith(0);
  });

  it('disposes the synth after look-ahead has already scheduled a note attack', async () => {
    const player = new MelodyPlayer();
    await player.play(shortMelody());

    // Simulate Transport look-ahead: callback runs and queues Web Audio events.
    fireTransportAt(0, 10);
    expect(mockTriggerAttackRelease).toHaveBeenCalledTimes(1);

    const pendingAfterLookAhead = [...scheduledCallbacks];
    player.stop();

    expect(mockSynthDispose).toHaveBeenCalledOnce();

    for (const entry of pendingAfterLookAhead) {
      entry.callback(100 + entry.time);
    }
    expect(mockTriggerAttackRelease).toHaveBeenCalledTimes(1);
  });

  it('prevents already-scheduled note callbacks from sounding after stop', async () => {
    const player = new MelodyPlayer();
    const onEventStart = vi.fn();
    await player.play(shortMelody(), { onEventStart });

    // Capture callbacks before stop clears them from the mock timeline.
    const pending = [...scheduledCallbacks];
    player.stop();

    for (const entry of pending) {
      entry.callback(100 + entry.time);
    }

    expect(mockTriggerAttackRelease).not.toHaveBeenCalled();
    expect(onEventStart).not.toHaveBeenCalled();
    expect(mockSynthDispose).toHaveBeenCalledOnce();
  });

  it('ignores stale session callbacks after synthesizer recreation', async () => {
    const player = new MelodyPlayer();
    const firstEventStart = vi.fn();
    const secondEventStart = vi.fn();

    await player.play(shortMelody(), { onEventStart: firstEventStart });
    expect(mockSynthConstructor).toHaveBeenCalledTimes(1);
    const sessionOneCallbacks = [...scheduledCallbacks];

    player.stop();
    expect(mockSynthDispose).toHaveBeenCalledOnce();

    await player.play(shortMelody(), { onEventStart: secondEventStart });
    expect(mockSynthConstructor).toHaveBeenCalledTimes(2);
    expect(mockToDestination).toHaveBeenCalledTimes(2);

    // Stale session-1 callbacks must not drive audio or UI.
    for (const entry of sessionOneCallbacks) {
      entry.callback(200 + entry.time);
    }
    expect(mockTriggerAttackRelease).not.toHaveBeenCalled();
    expect(firstEventStart).not.toHaveBeenCalled();
    expect(secondEventStart).not.toHaveBeenCalled();

    // Fresh session-2 callbacks still work on the new synth.
    fireTransportAt(0, 20);
    expect(mockTriggerAttackRelease).toHaveBeenCalledTimes(1);
    fireDrawAt(20);
    expect(secondEventStart).toHaveBeenCalledWith(0);
    expect(firstEventStart).not.toHaveBeenCalled();

    player.dispose();
  });

  it('cancels a previous session when play is requested again', async () => {
    const player = new MelodyPlayer();
    const firstComplete = vi.fn();
    const secondStarted = vi.fn();

    await player.play(shortMelody(), { onComplete: firstComplete });
    const firstIds = scheduledCallbacks.map((entry) => entry.id);

    await player.play(shortMelody(), { onStarted: secondStarted });

    for (const id of firstIds) {
      expect(mockClear).toHaveBeenCalledWith(id);
    }
    expect(mockSynthDispose).toHaveBeenCalled();
    expect(mockSynthConstructor).toHaveBeenCalledTimes(2);
    expect(secondStarted).toHaveBeenCalledOnce();
    expect(firstComplete).not.toHaveBeenCalled();
  });

  it('does not schedule when stop happens while Tone.start is pending', async () => {
    let resolveStart: (() => void) | undefined;
    mockStart.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveStart = resolve;
        }),
    );

    const player = new MelodyPlayer();
    const onStarted = vi.fn();
    const playPromise = player.play(shortMelody(), { onStarted });

    player.stop();
    resolveStart?.();
    await playPromise;

    expect(mockScheduleOnce).not.toHaveBeenCalled();
    expect(onStarted).not.toHaveBeenCalled();
  });

  it('does not schedule when dispose happens while Tone.start is pending', async () => {
    let resolveStart: (() => void) | undefined;
    mockStart.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveStart = resolve;
        }),
    );

    const player = new MelodyPlayer();
    const onStarted = vi.fn();
    const playPromise = player.play(shortMelody(), { onStarted });
    player.dispose();
    resolveStart?.();
    await playPromise;

    expect(mockScheduleOnce).not.toHaveBeenCalled();
    expect(onStarted).not.toHaveBeenCalled();
    expect(player.isDisposed).toBe(true);
  });

  it('does not schedule a stale session when another play starts during Tone.start', async () => {
    const startResolvers: Array<() => void> = [];
    mockStart.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          startResolvers.push(resolve);
        }),
    );

    const player = new MelodyPlayer();
    const firstStarted = vi.fn();
    const secondStarted = vi.fn();

    const firstPlay = player.play(shortMelody(), { onStarted: firstStarted });
    const secondPlay = player.play(shortMelody(), { onStarted: secondStarted });

    startResolvers[0]?.();
    await firstPlay;
    expect(firstStarted).not.toHaveBeenCalled();

    startResolvers[1]?.();
    await secondPlay;
    expect(secondStarted).toHaveBeenCalledOnce();
  });

  it('reports initialization failures through onError', async () => {
    mockStart.mockRejectedValue(new Error('AudioContext blocked'));
    const player = new MelodyPlayer();
    const onError = vi.fn();

    await player.play(shortMelody(), { onError });

    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: 'AudioContext blocked' }));
    expect(mockScheduleOnce).not.toHaveBeenCalled();
  });

  it('reports triggerAttackRelease failures through onError and aborts the session', async () => {
    const player = new MelodyPlayer();
    const onError = vi.fn();
    const onComplete = vi.fn();
    const attackError = new Error('synth failed');
    mockTriggerAttackRelease.mockImplementationOnce(() => {
      throw attackError;
    });

    await player.play(shortMelody(), { onError, onComplete });
    const pending = [...scheduledCallbacks];

    fireTransportAt(0, 10);

    expect(onError).toHaveBeenCalledWith(attackError);
    expect(mockSynthDispose).toHaveBeenCalled();

    for (const entry of pending) {
      entry.callback(100 + entry.time);
    }
    expect(mockTriggerAttackRelease).toHaveBeenCalledTimes(1);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('reports onEventStart failures through onError and aborts the session', async () => {
    const player = new MelodyPlayer();
    const onError = vi.fn();
    const uiError = new Error('UI highlight failed');
    const onEventStart = vi.fn(() => {
      throw uiError;
    });

    await player.play(shortMelody(), { onError, onEventStart });

    fireTransportAt(0, 10);
    fireDrawAt(10);

    expect(onError).toHaveBeenCalledWith(uiError);
    expect(mockSynthDispose).toHaveBeenCalled();
  });

  it('reports onComplete failures through onError', async () => {
    const player = new MelodyPlayer();
    const onError = vi.fn();
    const completeError = new Error('completion handler failed');
    const onComplete = vi.fn(() => {
      throw completeError;
    });

    await player.play(shortMelody(), { onError, onComplete });

    fireTransportAt(3, 13);
    fireDrawAt(13);

    expect(onError).toHaveBeenCalledWith(completeError);
    expect(mockSynthDispose).toHaveBeenCalled();
  });

  it('does not report onError for stale session callbacks that would throw', async () => {
    const player = new MelodyPlayer();
    const onError = vi.fn();
    mockTriggerAttackRelease.mockImplementation(() => {
      throw new Error('should stay silent for stale session');
    });

    await player.play(shortMelody(), { onError });
    const pending = [...scheduledCallbacks];
    player.stop();
    onError.mockClear();
    mockTriggerAttackRelease.mockClear();

    for (const entry of pending) {
      entry.callback(100 + entry.time);
    }

    expect(onError).not.toHaveBeenCalled();
    expect(mockTriggerAttackRelease).not.toHaveBeenCalled();
  });

  it('disposes the synth and ignores later play calls', async () => {
    const player = new MelodyPlayer();
    await player.play(shortMelody());
    player.dispose();

    await player.play(shortMelody());
    expect(mockScheduleOnce).toHaveBeenCalledTimes(4);
    expect(player.isDisposed).toBe(true);
  });
});
