import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SIM_START_MS } from '../mock-server/fixtures';
import { MockSimulationEngine } from '../mock-server/simulationEngine';
import { App } from '../src/app/App';
import { useSimulationStore } from '../src/store/simulationStore';

vi.mock('../src/services/simulationSocket', () => ({
  simulationSocket: {
    connect: vi.fn(),
    disconnect: vi.fn(),
    sendReset: vi.fn(() => true),
  },
}));

describe('App Phase 3B dashboard integration', () => {
  beforeEach(() => {
    useSimulationStore.getState().reset();
  });

  it('renders minimal header, 4 overview metrics, and 3-column dashboard without connection badges', () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    const snapshot = engine.getSnapshot();
    useSimulationStore.getState().setConnectionStatus('connected');
    useSimulationStore.getState().setSnapshot(snapshot);

    render(<App />);

    expect(screen.getByRole('heading', { name: 'ZestFlow' })).toBeInTheDocument();
    expect(screen.getByLabelText('Simulation clock')).toHaveTextContent('13:00:00');
    expect(screen.queryByText(/Logistics Intelligence/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/WS:/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/\b(Connected|Disconnected|Reconnecting)\b/i),
    ).not.toBeInTheDocument();

    const metrics = screen.getByLabelText('Overview metrics');
    expect(metrics).toHaveTextContent('Active Riders');
    expect(metrics).toHaveTextContent('Active Orders');
    expect(metrics).toHaveTextContent('Pooled Orders');
    expect(metrics).toHaveTextContent('A* Search');

    expect(screen.getByRole('heading', { name: 'Order Management' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Live Delivery Map' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Chaos Laboratory' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Routing Intelligence' })).toBeInTheDocument();
  });

  it('shows subtle interruption notice only when live data is interrupted', () => {
    useSimulationStore.getState().setConnectionStatus('connected');
    useSimulationStore.getState().setStale(true);

    render(<App />);

    expect(screen.getByRole('status')).toHaveTextContent(
      /Live updates are temporarily interrupted/i,
    );
  });

  it('opens Developer Tools drawer from the compact Dev header button', () => {
    render(<App />);

    expect(screen.queryByRole('dialog', { name: 'Developer Tools' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open Developer Tools' }));

    expect(screen.getByRole('dialog', { name: 'Developer Tools' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Create Immediate Order/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /WS RESET/i })).toBeInTheDocument();
  });
});
