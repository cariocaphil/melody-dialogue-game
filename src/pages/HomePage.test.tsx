import { render, screen, waitFor } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Melody } from '../domain/music/types.ts';
import { HomePage } from './HomePage.tsx';

const mockSetMelody = vi.fn();
const mockPlay = vi.fn(async () => undefined);
const mockStop = vi.fn();
const mockReplay = vi.fn(async () => undefined);

let hookState: {
  status: 'idle' | 'initializing' | 'playing' | 'completed' | 'error';
  activeEventIndex: number | null;
  error: string | null;
  melody: Melody | null;
};

vi.mock('../hooks/useMelodyPlayback.ts', () => ({
  useMelodyPlayback: () => ({
    ...hookState,
    setMelody: mockSetMelody,
    play: mockPlay,
    stop: mockStop,
    replay: mockReplay,
  }),
}));

vi.mock('../domain/music/melodyGenerator.ts', () => ({
  generateMelody: vi.fn(() => ({
    tempoBpm: 100,
    timeSignature: { numerator: 4, denominator: 4 },
    key: { root: 'C', scale: 'major' },
    measures: [
      {
        events: [
          { kind: 'note', midi: 60, durationTicks: 480, noteValue: 'quarter' },
          { kind: 'rest', durationTicks: 240, noteValue: 'eighth' },
          { kind: 'note', midi: 64, durationTicks: 480, noteValue: 'quarter' },
        ],
      },
    ],
  })),
}));

describe('HomePage playback UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    hookState = {
      status: 'idle',
      activeEventIndex: null,
      error: null,
      melody: null,
    };
  });

  it('shows an empty state and disables play/stop/replay until a melody exists', () => {
    render(<HomePage />);

    expect(
      screen.getByText(/Generate a melody to see its notes and rests/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Stop' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Replay' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Generate melody' })).toBeEnabled();
  });

  it('generates a melody through setMelody so prior replay eligibility is cleared', () => {
    render(<HomePage />);
    fireEvent.click(screen.getByRole('button', { name: 'Generate melody' }));

    expect(mockSetMelody).toHaveBeenCalledWith(
      expect.objectContaining({ tempoBpm: 100 }),
    );
  });

  it('renders note tiles, tempo, and enables play/replay when a melody is present', () => {
    hookState = {
      status: 'idle',
      activeEventIndex: null,
      error: null,
      melody: {
        tempoBpm: 100,
        timeSignature: { numerator: 4, denominator: 4 },
        key: { root: 'C', scale: 'major' },
        measures: [
          {
            events: [
              { kind: 'note', midi: 60, durationTicks: 480, noteValue: 'quarter' },
              { kind: 'rest', durationTicks: 240, noteValue: 'eighth' },
            ],
          },
        ],
      },
    };

    render(<HomePage />);

    expect(screen.getByText('Tempo: 100 BPM')).toBeInTheDocument();
    expect(screen.getByText('C4')).toBeInTheDocument();
    expect(screen.getByText('Rest')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Replay' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Stop' })).toBeDisabled();
  });

  it('highlights the active event while playing', () => {
    hookState = {
      status: 'playing',
      activeEventIndex: 0,
      error: null,
      melody: {
        tempoBpm: 100,
        timeSignature: { numerator: 4, denominator: 4 },
        key: { root: 'C', scale: 'major' },
        measures: [
          {
            events: [
              { kind: 'note', midi: 60, durationTicks: 480, noteValue: 'quarter' },
              { kind: 'note', midi: 62, durationTicks: 480, noteValue: 'quarter' },
            ],
          },
        ],
      },
    };

    render(<HomePage />);

    const active = screen.getByText('C4').closest('li');
    expect(active).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('button', { name: 'Play' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Stop' })).toBeEnabled();
  });

  it('shows an accessible alert when playback fails', () => {
    hookState = {
      status: 'error',
      activeEventIndex: null,
      error: 'AudioContext blocked',
      melody: null,
    };

    render(<HomePage />);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Playback error: AudioContext blocked',
    );
  });

  it('wires play, stop, and replay controls', async () => {
    hookState = {
      status: 'idle',
      activeEventIndex: null,
      error: null,
      melody: {
        tempoBpm: 100,
        timeSignature: { numerator: 4, denominator: 4 },
        key: { root: 'C', scale: 'major' },
        measures: [
          {
            events: [{ kind: 'note', midi: 60, durationTicks: 480, noteValue: 'quarter' }],
          },
        ],
      },
    };

    const { rerender } = render(<HomePage />);
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    await waitFor(() => expect(mockPlay).toHaveBeenCalled());

    hookState = { ...hookState, status: 'playing' };
    rerender(<HomePage />);
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(mockStop).toHaveBeenCalled();

    hookState = { ...hookState, status: 'completed' };
    rerender(<HomePage />);
    fireEvent.click(screen.getByRole('button', { name: 'Replay' }));
    await waitFor(() => expect(mockReplay).toHaveBeenCalled());
  });
});
