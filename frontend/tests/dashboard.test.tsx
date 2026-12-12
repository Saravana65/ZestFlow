import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SIM_START_MS } from '../mock-server/fixtures';
import { MockSimulationEngine } from '../mock-server/simulationEngine';
import { ChaosLabPanel } from '../src/features/chaos/ChaosLabPanel';
import { OrderManagementPanel } from '../src/features/orders/OrderManagementPanel';
import { OverviewMetrics } from '../src/features/telemetry/OverviewMetrics';
import { RoutingIntelligencePanel } from '../src/features/telemetry/RoutingIntelligencePanel';
import { deriveSnapshotTransitions } from '../src/hooks/useSnapshotEvents';
import * as apiClient from '../src/services/apiClient';

describe('Phase 3B dashboard components', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('displays Greedy Best-First Search label for GREEDY_BEST_FIRST', () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    engine.createOrder({
      restaurant: 'R',
      food_item: 'F',
      location: 'L',
      target_time: null,
    });
    engine.createOrder({
      restaurant: 'R2',
      food_item: 'F2',
      location: 'L2',
      target_time: null,
    });

    const snap = engine.getSnapshot();
    expect(snap.active_algorithm).toBe('GREEDY_BEST_FIRST');

    render(<OverviewMetrics snapshot={snap} />);
    expect(screen.getByText('Greedy Best-First Search')).toBeInTheDocument();
  });

  it('submits immediate order and displays success feedback without fabricating pulse', async () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    const snap = engine.getSnapshot();

    const createSpy = vi.spyOn(apiClient, 'createOrder').mockResolvedValue({
      success: true,
      order_id: 'ORD_199',
      state: 'KOT_FIRED_PREPARING',
    });

    render(<OrderManagementPanel snapshot={snap} />);

    expect(screen.getAllByText(/Pulse: Unavailable/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: /Create Order/i }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Created ORD_199 (KOT_FIRED_PREPARING)');
    });
    expect(createSpy).toHaveBeenCalledTimes(1);
  });

  it('renders total cost (f) only for A_STAR and derives real snapshot transitions', () => {
    const engine = new MockSimulationEngine({
      clock: () => DEFAULT_SIM_START_MS,
      simSecondsPerTick: 60,
    });
    const snap1 = engine.getSnapshot();
    const { rerender } = render(<RoutingIntelligencePanel snapshot={snap1} />);

    expect(screen.getByText('f(n) = g(n) + h(n)')).toBeInTheDocument();

    engine.createOrder({
      restaurant: 'R',
      food_item: 'F',
      location: 'L',
      target_time: null,
    });
    engine.createOrder({
      restaurant: 'R2',
      food_item: 'F2',
      location: 'L2',
      target_time: null,
    });
    const snap2 = engine.tick();
    expect(snap2.active_algorithm).toBe('GREEDY_BEST_FIRST');

    rerender(<RoutingIntelligencePanel snapshot={snap2} />);
    expect(screen.queryByText('f(n) = g(n) + h(n)')).not.toBeInTheDocument();
    expect(screen.getByText('f(n) = h(n)')).toBeInTheDocument();

    const transitions = deriveSnapshotTransitions(snap1, snap2);
    expect(transitions.some((t) => t.message.includes('Algorithm switched'))).toBe(true);
  });

  it('disables traffic and kitchen delay buttons when snapshot is null', () => {
    render(<ChaosLabPanel snapshot={null} />);

    expect(screen.getByRole('button', { name: 'Inject Traffic' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Apply Kitchen Delay' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Spawn Pool Order' })).toBeDisabled();
  });
});
