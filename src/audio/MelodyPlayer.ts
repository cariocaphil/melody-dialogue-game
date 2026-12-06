/**
 * MelodyPlayer schedules domain melodies on the shared Tone.js Transport.
 *
 * Ownership assumption: this application uses a single MelodyPlayer instance
 * against the shared Transport (and Draw) timeline. The player tracks only the
 * Transport event IDs it creates and clears those IDs via `transport.clear(id)`.
 * It never calls indiscriminate `transport.cancel()` so unrelated Transport
 * subscribers (if introduced later) are not wiped — callers must still honor
 * the single-active-player convention.
 *
 * Interruption / look-ahead: Transport callbacks fire slightly before the audible
 * time. By then `triggerAttackRelease` may already have scheduled Web Audio
 * envelope events that `transport.clear` and `triggerRelease` cannot cancel.
 * Stopping therefore disposes the Synth (disconnecting it from the destination)
 * and recreates a fresh instance on the next play.
 *
 * Scheduled-callback failures (Transport or Draw) abort the active session and
 * report through `onError`, still respecting session guards for stale callbacks.
 *
 * Verified against tone@15.1.22:
 * - `start`, `getTransport`, `scheduleOnce`, `clear(id)`, `stop`
 * - `Synth.triggerAttackRelease` / `dispose` (monophonic; not `releaseAll`)
 * - `getDraw().schedule` / `getDraw().cancel` for visual sync
 */

import {
  getDraw,
  getTransport,
  start as startAudioContext,
  Synth,
  type Synth as SynthType,
} from 'tone';
import { midiToFrequency } from './pitch.ts';
import { flattenMelodyEvents, melodyDurationSeconds, ticksToSeconds } from './timing.ts';
import type { MelodyPlayerCallbacks } from './types.ts';
import type { Melody } from '../domain/music/types.ts';

const SYNTH_OPTIONS = {
  oscillator: { type: 'triangle' as const },
  envelope: {
    attack: 0.01,
    decay: 0.12,
    sustain: 0.35,
    release: 0.25,
  },
};

export class MelodyPlayer {
  private synth: SynthType | null = null;
  private readonly ownedEventIds = new Set<number>();
  private sessionId = 0;
  private disposed = false;

  /**
   * Start playback of a melody. Any prior session owned by this player is
   * invalidated first. Safe to call again while a previous `Tone.start()` is
   * still pending — the earlier session will not schedule after init returns.
   */
  async play(melody: Melody, callbacks: MelodyPlayerCallbacks = {}): Promise<void> {
    if (this.disposed) {
      return;
    }

    const session = this.beginSession();

    try {
      await startAudioContext();
    } catch (error) {
      if (session !== this.sessionId || this.disposed) {
        return;
      }
      const normalized =
        error instanceof Error ? error : new Error('Failed to initialize audio context.');
      callbacks.onError?.(normalized);
      return;
    }

    // Revalidate after async init: stop / another play / dispose may have won.
    if (session !== this.sessionId || this.disposed) {
      return;
    }

    try {
      this.ensureSynth();
      this.scheduleMelody(melody, session, callbacks);
      getTransport().start();
      callbacks.onStarted?.();
    } catch (error) {
      if (session !== this.sessionId || this.disposed) {
        return;
      }
      this.clearOwnedTransportEvents();
      this.disposeSynth();
      this.stopTransportKeepingSession();
      const normalized =
        error instanceof Error ? error : new Error('Failed to schedule melody playback.');
      callbacks.onError?.(normalized);
    }
  }

  /** Cancel owned Transport events, dispose the synth, and invalidate the session. */
  stop(): void {
    if (this.disposed) {
      return;
    }
    this.beginSession();
  }

  /** Stop playback and release audio resources. Further play calls are no-ops. */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.beginSession();
    this.disposed = true;
  }

  /** Whether this player has been disposed. */
  get isDisposed(): boolean {
    return this.disposed;
  }

  private beginSession(): number {
    this.sessionId += 1;
    this.clearOwnedTransportEvents();
    this.disposeSynth();
    this.cancelOwnedDrawEvents();
    this.stopTransportKeepingSession();
    return this.sessionId;
  }

  private ensureSynth(): void {
    if (this.synth !== null) {
      return;
    }
    this.synth = new Synth(SYNTH_OPTIONS).toDestination();
  }

  /**
   * Dispose the current synth so look-ahead-scheduled Web Audio events cannot
   * keep sounding after interruption. The next play recreates a fresh synth.
   */
  private disposeSynth(): void {
    if (this.synth === null) {
      return;
    }
    this.synth.dispose();
    this.synth = null;
  }

  /**
   * Abort the active session and surface a scheduled-callback failure.
   * Stale sessions are ignored so stop / overlapping play cannot report late errors.
   */
  private reportScheduledError(
    session: number,
    callbacks: MelodyPlayerCallbacks,
    error: unknown,
  ): void {
    if (session !== this.sessionId || this.disposed) {
      return;
    }

    const normalized =
      error instanceof Error ? error : new Error('Scheduled playback callback failed.');

    this.beginSession();

    try {
      callbacks.onError?.(normalized);
    } catch {
      // Consumer errors must not escape into Tone's scheduler.
    }
  }

  private scheduleMelody(
    melody: Melody,
    session: number,
    callbacks: MelodyPlayerCallbacks,
  ): void {
    const transport = getTransport();
    const draw = getDraw();
    const flattened = flattenMelodyEvents(melody);

    for (const { index, startTick, event } of flattened) {
      const startSeconds = ticksToSeconds(startTick, melody.tempoBpm);
      const durationSeconds = ticksToSeconds(event.durationTicks, melody.tempoBpm);

      const eventId = transport.scheduleOnce((time) => {
        if (session !== this.sessionId || this.disposed) {
          return;
        }

        try {
          if (event.kind === 'note' && this.synth !== null) {
            this.synth.triggerAttackRelease(
              midiToFrequency(event.midi),
              durationSeconds,
              time,
            );
          }

          draw.schedule(() => {
            if (session !== this.sessionId || this.disposed) {
              return;
            }
            try {
              callbacks.onEventStart?.(index);
            } catch (error) {
              this.reportScheduledError(session, callbacks, error);
            }
          }, time);
        } catch (error) {
          this.reportScheduledError(session, callbacks, error);
        }
      }, startSeconds);

      this.ownedEventIds.add(eventId);
    }

    const totalSeconds = melodyDurationSeconds(melody);
    const completeId = transport.scheduleOnce((time) => {
      if (session !== this.sessionId || this.disposed) {
        return;
      }

      try {
        draw.schedule(() => {
          if (session !== this.sessionId || this.disposed) {
            return;
          }
          try {
            callbacks.onComplete?.();
          } catch (error) {
            this.reportScheduledError(session, callbacks, error);
          }
        }, time);
      } catch (error) {
        this.reportScheduledError(session, callbacks, error);
      }
    }, totalSeconds);

    this.ownedEventIds.add(completeId);
  }

  private clearOwnedTransportEvents(): void {
    const transport = getTransport();
    for (const eventId of this.ownedEventIds) {
      transport.clear(eventId);
    }
    this.ownedEventIds.clear();
  }

  /**
   * Under the single-player ownership assumption, cancel pending Draw callbacks
   * scheduled for UI sync. Session tokens remain the primary stale-callback guard.
   */
  private cancelOwnedDrawEvents(): void {
    getDraw().cancel(0);
  }

  private stopTransportKeepingSession(): void {
    const transport = getTransport();
    transport.stop();
    transport.position = 0;
  }
}
