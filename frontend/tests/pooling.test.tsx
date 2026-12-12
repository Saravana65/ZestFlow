import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOCK_CAMPUS_LOCATIONS } from '../mock-server/catalogueFixtures';
import { DEFAULT_SIM_START_MS } from '../mock-server/fixtures';
import { MockSimulationEngine } from '../mock-server/simulationEngine';
import { FreshnessIndicator } from '../src/components/FreshnessIndicator';
import { classifyFreshness } from '../src/utils/freshness';
import { FoodPoolingPage } from '../src/features/chaos/FoodPoolingPage';
import { createRiderScooterIcon } from '../src/features/map/mapIcons';
import { PoolingComparisonPanel } from '../src/features/telemetry/PoolingComparisonPanel';
import { PoolingIntelligencePanel } from '../src/features/telemetry/PoolingIntelligencePanel';
import { deriveSnapshotTransitions } from '../src/hooks/useSnapshotEvents';
import * as apiClient from '../src/services/apiClient';
import { useLocationStore } from '../src/store/locationStore';
import { useSimulationStore } from '../src/store/simulationStore';

describe('Phase 6 intelligent food pooling and freshness intelligence', () => {
  beforeEach(() => {
    useSimulationStore.getState().reset();
    useLocationStore.setState({
      locations: [...MOCK_CAMPUS_LOCATIONS],
      selectedLocationId: 'LOC_HOSTEL_GATE_2',
      loading: false,
      error: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('classifies freshness thresholds and renders accessible progressbar', () => {
    expect(classifyFreshness(20, 25).status).toBe('healthy');
    expect(classifyFreshness(8, 25).status).toBe('approaching');
    expect(classifyFreshness(4, 25).status).toBe('risk');

    render(<FreshnessIndicator remainingMins={4} limitMins={25} />);
    expect(screen.getByText('Freshness risk')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '16');
  });

  it('renders pooled rider badge only when carrying multiple orders', () => {
    const singleIcon = createRiderScooterIcon('R1', 45, false, 1);
    const singleHtml = typeof singleIcon.options.html === 'string' ? singleIcon.options.html : '';
    expect(singleHtml).not.toContain('x2');

    const pooledIcon = createRiderScooterIcon('R1', 45, true, 2);
    const pooledHtml = typeof pooledIcon.options.html === 'string' ? pooledIcon.options.html : '';
    expect(pooledHtml).toContain('x2');
  });

  it('displays rider capacity, pooling eligibility, and comparison metrics in Simulation Lab', async () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    engine.spawnPoolOrder({
      restaurant_id: 'REST_MEHFIL',
      menu_item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
      location_id: 'LOC_HOSTEL_GATE_2',
      target_time: null,
    });
    const snap = engine.getSnapshot();

    vi.spyOn(apiClient, 'fetchPoolingEligible').mockResolvedValue(engine.getPoolingEligible({}));

    render(
      <>
        <PoolingIntelligencePanel snapshot={snap} selectedRiderId="R1" />
        <PoolingComparisonPanel snapshot={snap} />
      </>,
    );

    await waitFor(() => {
      expect(screen.getByText('Eligible')).toBeInTheDocument();
    });
    expect(screen.getByText(/2 \/ 3 \(1 open\)/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Pooling Efficiency Metrics')).toHaveTextContent('Pooled Orders');
  });

  it('derives pooling, traffic, and freshness risk events from snapshot transitions', () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    const snap1 = engine.getSnapshot();

    engine.applyTraffic({
      rider_id: 'R1',
      route_version: 1,
      segment_index: 0,
      traffic_multiplier: 3.0,
    });
    engine.spawnPoolOrder({
      restaurant_id: 'REST_MEHFIL',
      menu_item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
      location_id: 'LOC_HOSTEL_GATE_2',
      target_time: null,
    });
    const snap2 = engine.tick();

    const events = deriveSnapshotTransitions(snap1, snap2);
    expect(events.some((e) => e.message.includes('traffic → 3x'))).toBe(true);
    expect(events.some((e) => e.message.includes('pooled'))).toBe(true);
  });

  it('shows stale-data warning on FoodPoolingPage when stream is stale', async () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    useSimulationStore.getState().setStale(true);
    vi.spyOn(apiClient, 'fetchRestaurants').mockResolvedValue(engine.getRestaurants({}));
    vi.spyOn(apiClient, 'fetchPoolingEligible').mockResolvedValue(engine.getPoolingEligible({}));

    render(<FoodPoolingPage />);

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(/Live simulation stream is stale/i);
    });
  });
});
