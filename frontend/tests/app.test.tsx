import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../src/app/App';

describe('App smoke test', () => {
  it('renders the ZestFlow frontend foundation shell', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'ZestFlow' })).toBeInTheDocument();
    expect(screen.getByText(/Phase 1 Foundation Ready/i)).toBeInTheDocument();
    expect(screen.getByText(/Status: disconnected/i)).toBeInTheDocument();
  });
});
