import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App.tsx';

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

  it('renders the static visualization of an unfinished melodic phrase', () => {
    render(<App />);

    expect(
      screen.getByRole('img', {
        name: /five-line musical staff showing an opening four-note melodic phrase/i,
      }),
    ).toBeInTheDocument();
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
