import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOCK_CAMPUS_LOCATIONS } from '../mock-server/catalogueFixtures';
import { DEFAULT_SIM_START_MS } from '../mock-server/fixtures';
import { MockSimulationEngine } from '../mock-server/simulationEngine';
import { ScheduledOrdersPage } from '../src/features/orders/ScheduledOrdersPage';
import { RestaurantDetailPage } from '../src/features/storefront/RestaurantDetailPage';
import * as apiClient from '../src/services/apiClient';
import { useLocationStore } from '../src/store/locationStore';
import {
  computeScheduledCountdowns,
  evaluatePredictedAccuracy,
  formatCountdownSeconds,
  toIstDateTimeInputs,
  validateScheduledTarget,
} from '../src/utils/timelyOrdering';

describe('Phase 5 timely ordering utilities', () => {
  it('handles IST timezone conversion and midnight rollover accurately', () => {
    const lateNightSim = '2026-12-11T23:45:00+05:30';
    const nextMs = Date.parse(lateNightSim) + 30 * 60 * 1000;
    const inputs = toIstDateTimeInputs(nextMs);
    expect(inputs).toEqual({ date: '2026-12-12', time: '00:15' });
  });

  it('rejects past target times relative to authoritative simulation clock', () => {
    const res = validateScheduledTarget('2026-12-11', '12:30', '2026-12-11T13:00:00+05:30');
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.error).toMatch(/future/i);
    }

    const ok = validateScheduledTarget('2026-12-11', '14:00', '2026-12-11T13:00:00+05:30');
    expect(ok).toEqual({ valid: true, iso: '2026-12-11T14:00:00+05:30' });
  });

  it('computes countdowns from simulation timestamps and handles missing ETA honestly', () => {
    const cd = computeScheduledCountdowns(
      '2026-12-11T14:00:00+05:30',
      '2026-12-11T13:30:00+05:30',
      '2026-12-11T13:00:00+05:30',
    );
    expect(cd.deliveryRemainingSeconds).toBe(3600);
    expect(cd.kotRemainingSeconds).toBe(1800);
    expect(formatCountdownSeconds(cd.kotRemainingSeconds)).toBe('30m 00s');

    const missingEta = evaluatePredictedAccuracy({
      state: 'SCHEDULED_HOLD',
      targetTime: '2026-12-11T14:00:00+05:30',
      liveEtaMins: null,
      simTime: '2026-12-11T13:00:00+05:30',
    });
    expect(missingEta.status).toBe('unavailable');

    const onTime = evaluatePredictedAccuracy({
      state: 'OUT_FOR_DELIVERY',
      targetTime: '2026-12-11T14:00:00+05:30',
      liveEtaMins: 60.0,
      simTime: '2026-12-11T13:00:00+05:30',
    });
    expect(onTime.status).toBe('on_time');

    const early = evaluatePredictedAccuracy({
      state: 'OUT_FOR_DELIVERY',
      targetTime: '2026-12-11T14:00:00+05:30',
      liveEtaMins: 50.0,
      simTime: '2026-12-11T13:00:00+05:30',
    });
    expect(early.status).toBe('early');

    const late = evaluatePredictedAccuracy({
      state: 'OUT_FOR_DELIVERY',
      targetTime: '2026-12-11T14:00:00+05:30',
      liveEtaMins: 70.0,
      simTime: '2026-12-11T13:00:00+05:30',
    });
    expect(late.status).toBe('late');
  });
});

describe('Phase 5 scheduled checkout and ScheduledOrdersPage', () => {
  beforeEach(() => {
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

  it('submits timezone-aware target_time from quick preset and prevents duplicate submissions', async () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    const snap = engine.getSnapshot();
    const detail = engine.getRestaurantDetail('REST_MEHFIL');
    vi.spyOn(apiClient, 'fetchRestaurantDetail').mockResolvedValue(detail);
    vi.spyOn(apiClient, 'fetchPoolingEligible').mockResolvedValue(engine.getPoolingEligible({}));

    const deferred: {
      resolve: (val: { success: boolean; order_id: string; state: 'SCHEDULED_HOLD' }) => void;
    } = {
      resolve: () => undefined,
    };
    const createSpy = vi.spyOn(apiClient, 'createOrder').mockImplementation(
      () =>
        new Promise((resolve) => {
          deferred.resolve = resolve;
        }),
    );

    render(
      <RestaurantDetailPage restaurantId="REST_MEHFIL" snapshot={snap} onNavigate={vi.fn()} />,
    );

    expect(await screen.findByRole('heading', { name: 'Chicken Dum Biryani' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Schedule delivery/i }));
    fireEvent.click(screen.getByRole('button', { name: 'In 2 hours' }));

    const submitBtn = screen.getByRole('button', { name: 'Place Order' });
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    expect(createSpy).toHaveBeenCalledWith({
      restaurant_id: 'REST_MEHFIL',
      menu_item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
      location_id: 'LOC_HOSTEL_GATE_2',
      target_time: '2026-12-11T15:00:00+05:30',
    });

    deferred.resolve({ success: true, order_id: 'ORD_501', state: 'SCHEDULED_HOLD' });
    expect(await screen.findByText(/ORD_501/i)).toBeInTheDocument();
  });

  it('renders Reverse KOT timeline, stale pause state, KOT transition, and reset on ScheduledOrdersPage', async () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    const created = engine.createOrder({
      restaurant_id: 'REST_MEHFIL',
      menu_item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
      location_id: 'LOC_HOSTEL_GATE_2',
      target_time: '2026-12-11T15:00:00+05:30',
    });
    const snap = engine.getSnapshot();
    const scheduledOrder = engine.getOrderDetail(created.order_id);

    vi.spyOn(apiClient, 'fetchOrders').mockResolvedValue({
      orders: [scheduledOrder],
      total: 1,
      counts: { total: 1, active: 0, scheduled: 1, completed: 0 },
    });

    const { rerender } = render(
      <ScheduledOrdersPage snapshot={snap} isStale={false} onNavigate={vi.fn()} />,
    );

    expect(await screen.findByText(created.order_id)).toBeInTheDocument();
    expect(screen.getByText(/Reverse KOT Schedule/i)).toBeInTheDocument();
    expect(screen.getByText(/Starts in/i)).toBeInTheDocument();

    // Stale stream pauses countdown
    rerender(<ScheduledOrdersPage snapshot={snap} isStale={true} onNavigate={vi.fn()} />);
    expect(screen.getByText(/Countdown paused \(stale stream\)/i)).toBeInTheDocument();

    // Simulation reset removes obsolete scheduled order
    rerender(
      <ScheduledOrdersPage
        snapshot={{ ...snap, orders: [] }}
        isStale={false}
        onNavigate={vi.fn()}
      />,
    );
    await waitFor(() => {
      expect(screen.getByText(/No upcoming scheduled orders/i)).toBeInTheDocument();
    });
  });
});
