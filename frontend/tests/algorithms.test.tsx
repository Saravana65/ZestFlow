import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SIM_START_MS, formatKolkataIso } from '../mock-server/fixtures';
import { MockSimulationEngine } from '../mock-server/simulationEngine';
import { AlgorithmComparisonPanel } from '../src/features/telemetry/AlgorithmComparisonPanel';
import { AlgorithmCostVisualization } from '../src/features/telemetry/AlgorithmCostVisualization';
import { AlgorithmSwitchingPanel } from '../src/features/telemetry/AlgorithmSwitchingPanel';
import { DecisionExplanationPanel } from '../src/features/telemetry/DecisionExplanationPanel';
import { ScheduledIntelligencePanel } from '../src/features/telemetry/ScheduledIntelligencePanel';
import { TelemetryHistoryPanel } from '../src/features/telemetry/TelemetryHistoryPanel';

describe('Phase 7 algorithm visualization and routing intelligence', () => {
  it('renders A* f(n) = g(n) + h(n), GBFS f(n) = h(n), and missing telemetry state', () => {
    const { rerender } = render(
      <AlgorithmCostVisualization algorithm="A_STAR" gCost={3.2} hCost={5.8} />,
    );
    expect(screen.getByText('f(n) = g(n) + h(n)')).toBeInTheDocument();
    expect(screen.getByText('9.00')).toBeInTheDocument();

    rerender(<AlgorithmCostVisualization algorithm="GREEDY_BEST_FIRST" gCost={3.2} hCost={5.8} />);
    expect(screen.getByText('f(n) = h(n)')).toBeInTheDocument();
    expect(screen.queryByText('9.00')).not.toBeInTheDocument();

    rerender(
      <AlgorithmCostVisualization algorithm={undefined} gCost={undefined} hCost={undefined} />,
    );
    expect(screen.getByText(/Algorithm cost telemetry unavailable/i)).toBeInTheDocument();
  });

  it('tracks algorithm switching threshold and previous algorithm', () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    const snap1 = engine.getSnapshot();

    const { rerender } = render(<AlgorithmSwitchingPanel snapshot={snap1} />);
    expect(screen.getByText(/Threshold: ≥4 orders/i)).toBeInTheDocument();
    expect(screen.getByText('A* Search')).toBeInTheDocument();

    engine.createOrder({ restaurant: 'R', food_item: 'F', location: 'L', target_time: null });
    engine.createOrder({ restaurant: 'R2', food_item: 'F2', location: 'L2', target_time: null });
    const snap2 = engine.tick();

    rerender(<AlgorithmSwitchingPanel snapshot={snap2} />);
    expect(screen.getByText('Greedy Best-First Search')).toBeInTheDocument();
    expect(screen.getByText(/Switched from A\* Search/i)).toBeInTheDocument();
  });

  it('renders educational algorithm comparison and unavailable benchmark notice', () => {
    render(<AlgorithmComparisonPanel />);

    expect(screen.getByText('A* Search')).toBeInTheDocument();
    expect(screen.getByText('Dijkstra')).toBeInTheDocument();
    expect(screen.getByText('Greedy Best-First')).toBeInTheDocument();
    expect(screen.getByText(/Live node-expansion benchmarks are not emitted/i)).toBeInTheDocument();
  });

  it('records bounded telemetry history and clears on simulation reset', () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    const snap1 = engine.getSnapshot();
    const { rerender } = render(<TelemetryHistoryPanel snapshot={snap1} selectedRiderId="R1" />);
    expect(screen.getByText('1 / 30')).toBeInTheDocument();

    const snap2 = engine.tick();
    rerender(<TelemetryHistoryPanel snapshot={snap2} selectedRiderId="R1" />);
    expect(screen.getByText('2 / 30')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Live ETA sparkline' })).toBeInTheDocument();

    rerender(<TelemetryHistoryPanel snapshot={null} selectedRiderId="R1" />);
    expect(screen.getByText('0 / 30')).toBeInTheDocument();
  });

  it('renders DecisionExplanationPanel and Reverse KOT formula in ScheduledIntelligencePanel', () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    engine.createOrder({
      restaurant_id: 'REST_MEHFIL',
      menu_item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
      location_id: 'LOC_HOSTEL_GATE_2',
      target_time: formatKolkataIso(DEFAULT_SIM_START_MS + 45 * 60_000),
    });
    const snap = engine.getSnapshot();

    render(
      <>
        <DecisionExplanationPanel snapshot={snap} />
        <ScheduledIntelligencePanel snapshot={snap} />
      </>,
    );

    expect(screen.getByText('T_trigger = T_target - (KPT + Transit + Buffer)')).toBeInTheDocument();
  });
});
