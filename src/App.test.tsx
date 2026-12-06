import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App.tsx';

vi.mock('./hooks/useMelodyPlayback.ts', () => ({
  useMelodyPlayback: () => ({
    status: 'idle',
    activeEventIndex: null,
    error: null,
    melody: null,
    setMelody: vi.fn(),
    play: vi.fn(async () => undefined),
    stop: vi.fn(),
    replay: vi.fn(async () => undefined),
  }),
}));

describe('App', () => {
  it('renders the application title and subtitle', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { level: 1, name: 'Melodic Dialogue' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('An interactive game of chance and musical creativity'),
    ).toBeInTheDocument();
  });

  it('renders the melody playback workspace', () => {
    render(<App />);

    expect(screen.getByRole('heading', { level: 2, name: 'Melody playback' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate melody' })).toBeInTheDocument();
  });

  it('renders the three gameplay instructions: listen, continue, compose', () => {
    render(<App />);

    expect(screen.getByRole('heading', { level: 3, name: 'Listen' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Continue' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Compose' })).toBeInTheDocument();
  });

  it('renders a disabled Start Game button', () => {
    render(<App />);

    const startButton = screen.getByRole('button', { name: 'Start Game' });
    expect(startButton).toBeInTheDocument();
    expect(startButton).toBeDisabled();
  });
});
