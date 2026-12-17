import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOCK_CAMPUS_LOCATIONS } from '../mock-server/catalogueFixtures';
import { DEFAULT_SIM_START_MS, formatKolkataIso } from '../mock-server/fixtures';
import { MockSimulationEngine } from '../mock-server/simulationEngine';
import { ScheduledDeliveryTimeline } from '../src/components/ScheduledDeliveryTimeline';
import { OrdersPage } from '../src/features/orders/OrdersPage';
import { RestaurantDetailPage } from '../src/features/storefront/RestaurantDetailPage';
import * as apiClient from '../src/services/apiClient';
import { ApiError } from '../src/services/apiClient';
import { useLocationStore } from '../src/store/locationStore';
import { useSimulationStore } from '../src/store/simulationStore';
import {
  buildScheduledTargetIso,
  defaultScheduleSelection,
  evaluatePunctuality,
  formatKotCountdown,
} from '../src/utils/scheduling';

describe('Phase 5 timely ordering and scheduled delivery', () => {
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

  it('builds timezone-aware Asia/Kolkata timestamps for today, tomorrow, and rejects past times', () => {
    const simTime = '2026-12-12T14:00:00+05:30';

    const todayOk = buildScheduledTargetIso('today', '', '15:30', simTime);
    expect(todayOk.error).toBeNull();
    expect(todayOk.iso).toBe('2026-12-12T15:30:00+05:30');

    const tomorrowOk = buildScheduledTargetIso('tomorrow', '', '09:00', simTime);
    expect(tomorrowOk.error).toBeNull();
    expect(tomorrowOk.iso).toBe('2026-12-13T09:00:00+05:30');

    const pastToday = buildScheduledTargetIso('today', '', '13:00', simTime);
    expect(pastToday.error).toMatch(/future/i);
  });

  it('computes KOT countdown and delivery punctuality statuses accurately', () => {
    const simTime = '2026-12-12T14:00:00+05:30';

    expect(formatKotCountdown('2026-12-12T14:05:30+05:30', simTime, false)).toBe('5m 30s');
    expect(formatKotCountdown('2026-12-12T14:05:30+05:30', simTime, true)).toBe('Triggered');
    expect(formatKotCountdown(undefined, simTime, false)).toBe('Unavailable');

    expect(
      evaluatePunctuality(
        { state: 'SCHEDULED_HOLD', target_time: '2026-12-12T19:58:00+05:30', live_eta_mins: 22 },
        '2026-12-12T19:13:00+05:30',
      ),
    ).toEqual({
      status: 'pending',
      label: 'Scheduled for 19:58:00',
      diffMins: null,
    });

    expect(
      evaluatePunctuality(
        { state: 'OUT_FOR_DELIVERY', target_time: '2026-12-12T14:15:00+05:30', live_eta_mins: 15 },
        simTime,
      ).status,
    ).toBe('on_time');

    expect(
      evaluatePunctuality(
        { state: 'OUT_FOR_DELIVERY', target_time: '2026-12-12T14:15:00+05:30', live_eta_mins: 8 },
        simTime,
      ).status,
    ).toBe('early');

    expect(
      evaluatePunctuality(
        { state: 'OUT_FOR_DELIVERY', target_time: '2026-12-12T14:15:00+05:30', live_eta_mins: 22 },
        simTime,
      ).status,
    ).toBe('late');

    expect(
      evaluatePunctuality(
        { state: 'DELIVERED', target_time: '2026-12-12T14:15:00+05:30', live_eta_mins: 0 },
        simTime,
      ).status,
    ).toBe('delivered');

    expect(
      evaluatePunctuality(
        { state: 'OUT_FOR_DELIVERY', target_time: null, live_eta_mins: 10 },
        simTime,
      ).status,
    ).toBe('unavailable');
  });

  it('renders ScheduledDeliveryTimeline with live KOT countdown', () => {
    render(
      <ScheduledDeliveryTimeline
        state="SCHEDULED_HOLD"
        createdAt="2026-12-12T13:00:00+05:30"
        targetTime="2026-12-12T14:00:00+05:30"
        kotTriggerTime="2026-12-12T13:30:00+05:30"
        kotFired={false}
        kptRemainingMins={14}
        simTimeIso="2026-12-12T13:20:00+05:30"
      />,
    );

    expect(screen.getByLabelText('Scheduled delivery timeline')).toBeInTheDocument();
    expect(screen.getByText('10m 00s')).toBeInTheDocument();
  });

  it('supports Schedule Delivery checkout, feasibility estimate, confirmation, and backend rejection', async () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    useSimulationStore.getState().setSnapshot(engine.getSnapshot());

    vi.spyOn(apiClient, 'fetchRestaurantDetail').mockResolvedValue(
      engine.getRestaurantDetail('REST_MEHFIL'),
    );
    vi.spyOn(apiClient, 'fetchPoolingEligible').mockResolvedValue(engine.getPoolingEligible({}));
    vi.spyOn(apiClient, 'estimateSchedule').mockResolvedValue(
      engine.estimateSchedule({
        restaurant: 'Mehfil Biryani',
        food_item: 'Chicken Dum Biryani',
        location: 'Hostel Gate 2',
        target_time: formatKolkataIso(DEFAULT_SIM_START_MS + 45 * 60_000),
      }),
    );

    const createSpy = vi
      .spyOn(apiClient, 'createOrder')
      .mockRejectedValueOnce(new ApiError('VALIDATION_ERROR', 422, 'Target time too soon'))
      .mockResolvedValueOnce({
        success: true,
        order_id: 'ORD_500',
        state: 'SCHEDULED_HOLD',
      });
    vi.spyOn(apiClient, 'fetchOrderDetail').mockResolvedValue(engine.getOrderDetail('ORD_100'));

    render(<RestaurantDetailPage restaurantId="REST_MEHFIL" onNavigate={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Schedule Delivery/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Schedule Delivery/i }));

    await waitFor(() => {
      expect(screen.getByText(/Schedule feasible/i)).toBeInTheDocument();
    });

    // First submit triggers backend 422 rejection
    fireEvent.click(screen.getByRole('button', { name: 'Place Order' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Target time too soon');
    });

    // Second submit succeeds and shows Order Confirmation
    fireEvent.click(screen.getByRole('button', { name: 'Place Order' }));
    await waitFor(() => {
      expect(screen.getByText('Order ORD_500 Confirmed')).toBeInTheDocument();
    });
    expect(createSpy).toHaveBeenCalledTimes(2);
  });

  it('retains scheduled orders in Scheduled Orders page even after leaving SCHEDULED_HOLD', async () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    const targetIso = formatKolkataIso(DEFAULT_SIM_START_MS + 45 * 60_000);
    const created = engine.createOrder({
      restaurant_id: 'REST_MEHFIL',
      menu_item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
      location_id: 'LOC_HOSTEL_GATE_2',
      target_time: targetIso,
    });

    vi.spyOn(apiClient, 'fetchOrders').mockResolvedValue(engine.getOrders({}));

    render(
      <OrdersPage snapshot={engine.getSnapshot()} initialTab="scheduled" onNavigate={vi.fn()} />,
    );

    await waitFor(() => {
      expect(screen.getByText(created.order_id)).toBeInTheDocument();
    });
  });

  it('derives defaultScheduleSelection from snapshot.sim_time and handles IST midnight rollover', () => {
    const lateNightSim = '2026-12-14T23:30:00+05:30';
    const next = defaultScheduleSelection(lateNightSim, 45);
    expect(next.dayMode).toBe('tomorrow');
    expect(next.customDate).toBe('2026-12-15');
    expect(next.timeHHmm).toBe('00:15');

    const built = buildScheduledTargetIso(
      next.dayMode,
      next.customDate,
      next.timeHHmm,
      lateNightSim,
    );
    expect(built.error).toBeNull();
    expect(built.iso).toBe('2026-12-15T00:15:00+05:30');
  });

  it('shows accelerated 10x simulation clock notice and syncs Schedule Delivery defaults from snapshot', async () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    useSimulationStore.setState({ snapshot: null });

    vi.spyOn(apiClient, 'fetchRestaurantDetail').mockResolvedValue(
      engine.getRestaurantDetail('REST_MEHFIL'),
    );
    vi.spyOn(apiClient, 'fetchPoolingEligible').mockResolvedValue(engine.getPoolingEligible({}));
    vi.spyOn(apiClient, 'estimateSchedule').mockResolvedValue(
      engine.estimateSchedule({
        restaurant: 'Mehfil Biryani',
        food_item: 'Chicken Dum Biryani',
        location: 'Hostel Gate 2',
        target_time: formatKolkataIso(DEFAULT_SIM_START_MS + 45 * 60_000),
      }),
    );

    const { rerender } = render(
      <RestaurantDetailPage restaurantId="REST_MEHFIL" snapshot={null} onNavigate={vi.fn()} />,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Schedule Delivery/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Schedule Delivery/i }));
    expect(screen.getByText(/accelerated 10x simulation clock/i)).toBeInTheDocument();
    expect(screen.getByText(/Syncing simulation clock/i)).toBeInTheDocument();

    const liveSnap = engine.getSnapshot();
    useSimulationStore.getState().setSnapshot(liveSnap);
    rerender(
      <RestaurantDetailPage restaurantId="REST_MEHFIL" snapshot={liveSnap} onNavigate={vi.fn()} />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Schedule Delivery/i }));

    await waitFor(() => {
      expect(screen.queryByText(/Syncing simulation clock/i)).not.toBeInTheDocument();
    });
  });
});
