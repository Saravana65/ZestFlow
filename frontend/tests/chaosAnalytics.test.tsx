import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOCK_CAMPUS_LOCATIONS, MOCK_RESTAURANTS } from '../mock-server/catalogueFixtures';
import { ChaosLabPanel } from '../src/features/chaos/ChaosLabPanel';
import {
  appendBoundedMetricsSample,
  captureDisruptionBaseline,
  computeDisruptionComparison,
} from '../src/features/chaos/disruptionAnalytics';
import { EnvironmentWeatherCard } from '../src/features/chaos/EnvironmentWeatherCard';
import {
  deriveSnapshotTransitions,
  mergeBoundedEvents,
  type SnapshotEvent,
} from '../src/hooks/useSnapshotEvents';
import * as apiClient from '../src/services/apiClient';
import { ApiError } from '../src/services/apiClient';
import { useLocationStore } from '../src/store/locationStore';
import type { SimulationSnapshot } from '../src/types/simulation';

function makeSnapshot(overrides: Partial<SimulationSnapshot> = {}): SimulationSnapshot {
  return {
    sim_time: '2026-12-11T13:05:00+05:30',
    active_algorithm: 'A_STAR',
    riders: [
      {
        rider_id: 'R1',
        lat: 17.519,
        lon: 78.63,
        bearing: 45,
        speed_kmh: 24,
        state: 'OUT_FOR_DELIVERY',
        route_version: 1,
        route_coords: [
          [17.519, 78.63],
          [17.521, 78.632],
          [17.523, 78.634],
        ],
        segment_traffic_multipliers: [1.0, 1.0],
        current_segment_idx: 0,
        segment_progress: 0.25,
        pooled_order_ids: ['ORD_101'],
        live_eta_mins: 8.0,
        g_cost: 2.0,
        h_cost: 6.0,
      },
    ],
    orders: [
      {
        order_id: 'ORD_101',
        rider_id: 'R1',
        restaurant: 'Mehfil Biryani',
        food_item: 'Chicken Dum Biryani',
        location: 'Hostel Gate 2',
        restaurant_coords: [17.519, 78.63],
        drop_coords: [17.523, 78.634],
        state: 'KOT_FIRED_PREPARING',
        created_at: '2026-12-11T12:55:00+05:30',
        target_time: null,
        kot_trigger_time: '2026-12-11T12:55:00+05:30',
        kot_fired: true,
        kpt_remaining_mins: 6.0,
        live_eta_mins: 14.0,
        freshness_limit_mins: 35.0,
        freshness_remaining_mins: 32.0,
        live_pulse_score: null,
        review_tags: [],
        is_pooled: false,
      },
    ],
    ...overrides,
  };
}

describe('Phase 6 chaos simulation and disruption analytics', () => {
  beforeEach(() => {
    useLocationStore.setState({
      locations: [...MOCK_CAMPUS_LOCATIONS],
      selectedLocationId: 'LOC_HOSTEL_GATE_2',
      loading: false,
      error: null,
    });
    vi.spyOn(apiClient, 'fetchRestaurants').mockResolvedValue({
      restaurants: [...MOCK_RESTAURANTS],
      total: MOCK_RESTAURANTS.length,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('captures baseline and computes before/after comparison including missing entities', () => {
    const before = makeSnapshot();
    const baseRider = before.riders[0];
    const baseOrder = before.orders[0];
    if (!baseRider || !baseOrder) throw new Error('Expected baseRider and baseOrder');
    const baseline = captureDisruptionBaseline(before, {
      eventLabel: 'Traffic 3.0x on R1',
      riderId: 'R1',
      segmentIndex: 1,
      orderId: 'ORD_101',
    });

    const after = makeSnapshot({
      sim_time: '2026-12-11T13:05:10+05:30',
      active_algorithm: 'GREEDY_BEST_FIRST',
      riders: [
        {
          ...baseRider,
          speed_kmh: 12,
          route_version: 2,
          segment_traffic_multipliers: [1.0, 3.0],
          live_eta_mins: 13.5,
        },
      ],
      orders: [
        {
          ...baseOrder,
          kpt_remaining_mins: 11.0,
          live_eta_mins: 19.5,
          is_pooled: true,
        },
      ],
    });

    const rows = computeDisruptionComparison(baseline, after);
    const algoRow = rows.find((r) => r.label === 'Routing Algorithm');
    expect(algoRow).toEqual({
      label: 'Routing Algorithm',
      before: 'A_STAR',
      after: 'GREEDY_BEST_FIRST',
      source: 'backend',
    });
    const distRow = rows.find((r) => r.label === 'Remaining Route Dist.');
    expect(distRow?.source).toBe('derived');

    const cleared = makeSnapshot({ sim_time: '2026-12-11T13:06:00+05:30', riders: [], orders: [] });
    const missingRows = computeDisruptionComparison(baseline, cleared);
    expect(missingRows.find((r) => r.label === 'Rider R1 ETA')?.after).toBe('Unavailable');
    expect(missingRows.find((r) => r.label === 'ORD_101 Live ETA')?.after).toBe('Unavailable');
  });

  it('deduplicates and bounds metrics history and snapshot events', () => {
    let history = appendBoundedMetricsSample([], makeSnapshot(), 3);
    // Same sim_time should replace/deduplicate
    history = appendBoundedMetricsSample(history, makeSnapshot(), 3);
    expect(history).toHaveLength(1);

    for (let i = 1; i <= 5; i += 1) {
      history = appendBoundedMetricsSample(
        history,
        makeSnapshot({ sim_time: `2026-12-11T13:05:0${String(i)}+05:30` }),
        3,
      );
    }
    expect(history).toHaveLength(3);

    const existing: SnapshotEvent[] = [
      { id: 'e1', simTime: 't1', message: 'one', source: 'BACKEND' },
      { id: 'e2', simTime: 't2', message: 'two', source: 'BACKEND' },
    ];
    const merged = mergeBoundedEvents(
      existing,
      [
        { id: 'e1', simTime: 't1', message: 'dup', source: 'REQUEST' },
        { id: 'e3', simTime: 't3', message: 'three', source: 'REQUEST' },
      ],
      2,
    );
    expect(merged.map((e) => e.id)).toEqual(['e1', 'e3']);
  });

  it('derives algorithm, route_version, ETA transitions and detects simulation reset', () => {
    const prev = makeSnapshot();
    const prevRider = prev.riders[0];
    const prevOrder = prev.orders[0];
    if (!prevRider || !prevOrder) throw new Error('Expected prevRider and prevOrder');
    const next = makeSnapshot({
      sim_time: '2026-12-11T13:05:05+05:30',
      active_algorithm: 'GREEDY_BEST_FIRST',
      riders: [
        {
          ...prevRider,
          route_version: 2,
          segment_traffic_multipliers: [3.0, 1.0],
        },
      ],
      orders: [
        {
          ...prevOrder,
          live_eta_mins: 17.5,
        },
      ],
    });
    const events = deriveSnapshotTransitions(prev, next);
    expect(events.some((e) => e.message.includes('A_STAR → GREEDY_BEST_FIRST'))).toBe(true);
    expect(events.some((e) => e.message.includes('route_version → v2'))).toBe(true);
    expect(events.some((e) => e.message.includes('ETA: 14.0m → 17.5m'))).toBe(true);

    const resetSnap = makeSnapshot({
      sim_time: '2026-12-11T13:05:10+05:30',
      orders: [],
      riders: [],
    });
    const resetEvents = deriveSnapshotTransitions(next, resetSnap);
    expect(resetEvents).toHaveLength(1);
    expect(resetEvents[0]?.message).toContain('Simulation reset');
  });

  it('validates traffic/delay bounds, prevents duplicate submissions, and handles 409', async () => {
    const snap = makeSnapshot();
    const injectTrafficSpy = vi
      .spyOn(apiClient, 'injectTraffic')
      .mockRejectedValueOnce(new ApiError('CONFLICT', 409, 'Stale route_version'));

    const onSelectSegmentIndex = vi.fn();
    render(
      <ChaosLabPanel
        snapshot={snap}
        selectedRiderId="R1"
        selectedSegmentIndex={1}
        onSelectSegmentIndex={onSelectSegmentIndex}
      />,
    );

    // Out-of-bounds traffic multiplier
    const multInput = screen.getByLabelText(/Multiplier/i);
    fireEvent.change(multInput, { target: { value: '60' } });
    fireEvent.click(screen.getByRole('button', { name: 'Inject Traffic' }));
    expect(await screen.findByText(/between 1\.0 and 50\.0/i)).toBeTruthy();
    expect(injectTrafficSpy).not.toHaveBeenCalled();

    // Valid multiplier triggers 409 handling and invalidates previous segment selection
    fireEvent.change(multInput, { target: { value: '3.0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Inject Traffic' }));
    await waitFor(() => {
      expect(injectTrafficSpy).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText(/Stale route_version/i)).toBeTruthy();
    expect(onSelectSegmentIndex).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Inject Traffic' }).hasAttribute('disabled')).toBe(
      true,
    );

    // Kitchen delay validation (> 180)
    const delayInput = screen.getByLabelText(/Delay \(mins\)/i);
    fireEvent.change(delayInput, { target: { value: '200' } });
    fireEvent.click(screen.getByRole('button', { name: 'Apply Kitchen Delay' }));
    expect(await screen.findByText(/between 1 and 180 minutes/i)).toBeTruthy();
  });

  it('requires confirmation for surge simulation and reset, and prevents duplicate surge requests', async () => {
    const snap = makeSnapshot();
    type CreateOrderResult = Awaited<ReturnType<typeof apiClient.createOrder>>;
    const pendingResolvers: Array<(v: CreateOrderResult) => void> = [];
    const createOrderSpy = vi.spyOn(apiClient, 'createOrder').mockImplementation(
      () =>
        new Promise((resolve) => {
          pendingResolvers.push(resolve);
        }),
    );
    const resetSpy = vi.spyOn(apiClient, 'resetSimulation').mockResolvedValue({
      success: true,
      running: true,
      sim_time: '2026-12-11T13:00:00+05:30',
    });
    const onSimulationReset = vi.fn();

    render(<ChaosLabPanel snapshot={snap} onSimulationReset={onSimulationReset} />);

    await waitFor(() => {
      expect(apiClient.fetchRestaurants).toHaveBeenCalled();
    });

    // Surge requires 2-step confirmation
    fireEvent.click(screen.getByRole('button', { name: /Prepare 3-Order Surge/i }));
    const confirmSurgeBtn = screen.getByRole('button', { name: /Confirm 3 Orders/i });
    fireEvent.click(confirmSurgeBtn);

    await waitFor(() => {
      expect(createOrderSpy).toHaveBeenCalled();
    });

    // Finish pending createOrder promises sequentially and verify Reset is disabled while pending
    expect(screen.getByRole('button', { name: /^Reset$/i }).hasAttribute('disabled')).toBe(true);
    for (let i = 0; i < 3; i += 1) {
      await waitFor(() => {
        expect(pendingResolvers.length).toBeGreaterThan(i);
      });
      const resolver = pendingResolvers[i];
      if (resolver) {
        resolver({
          success: true,
          order_id: `ORD_${String(200 + i)}`,
          state: 'KOT_FIRED_PREPARING',
        });
      }
    }

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Reset$/i }).hasAttribute('disabled')).toBe(false);
    });

    // Reset requires 2-step confirmation
    fireEvent.click(screen.getByRole('button', { name: /^Reset$/i }));
    fireEvent.click(screen.getByRole('button', { name: /^Confirm$/i }));
    await waitFor(() => {
      expect(resetSpy).toHaveBeenCalledTimes(1);
      expect(onSimulationReset).toHaveBeenCalledTimes(1);
    });
  });

  it('renders read-only environmental weather telemetry and unavailable fallback', async () => {
    vi.spyOn(apiClient, 'fetchEnvironmentStatus').mockResolvedValue({
      tomtom_enabled: false,
      tomtom_key_configured: false,
      weather_enabled: true,
      rerouting_enabled: true,
      requests_today: 1,
      max_requests_per_day: 2500,
      requests_month: 1,
      max_requests_per_month: 50000,
      circuit_open: false,
      active_observations: 1,
      cache_stats: {},
    });
    vi.spyOn(apiClient, 'fetchWeather').mockResolvedValue({
      observation: {
        lat: 17.52,
        lon: 78.63,
        temperature_c: 29.4,
        precipitation_mm: 0.0,
        rain_mm: 0.0,
        weather_code: 1,
        wind_speed_kmh: 11.2,
        wind_gusts_kmh: 15.0,
        observation_time: '2026-12-11T13:05:00+05:30',
        retrieved_at: '2026-12-11T13:05:00+05:30',
        is_forecast: false,
        data_source: 'Open-Meteo',
        cache_status: 'MISS',
        attribution: 'Open-Meteo',
      },
      adjustment: {
        weather_multiplier: 1.0,
        severity: 'CLEAR',
        uncertainty_factor: 0.0,
        unsafe_conditions: false,
        temperature_sensitivity_impact: 'NONE',
      },
    });

    render(<EnvironmentWeatherCard />);
    expect(await screen.findByText(/1.00x/i)).toBeTruthy();
    expect(screen.getByText(/29.4°C/i)).toBeTruthy();
    expect(screen.getByText(/Read-only environmental telemetry/i)).toBeTruthy();
  });
});
