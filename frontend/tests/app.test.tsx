import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/app/App';
import { useSimulationStore } from '../src/store/simulationStore';

vi.mock('../src/services/simulationSocket', () => ({
  simulationSocket: {
    connect: vi.fn(),
    disconnect: vi.fn(),
    sendReset: vi.fn(() => true),
  },
}));

describe('App verification shell smoke test', () => {
  beforeEach(() => {
    useSimulationStore.getState().reset();
  });

  it('renders the Phase 2 verification shell and dev controls', () => {
    render(<App />);

    expect(screen.getByRole('heading', { name: 'ZestFlow' })).toBeInTheDocument();
    expect(screen.getByText(/WS: disconnected/i)).toBeInTheDocument();
    expect(screen.getByText(/Temporary Development Verification Controls/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create Immediate Order/i })).toBeInTheDocument();
  });
});
