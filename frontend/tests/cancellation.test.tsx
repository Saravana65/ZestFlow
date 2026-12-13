import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ScheduleEstimateRequestSchema } from '../src/schemas/catalogue';
import { CancelOrderResponseSchema, SimulationSnapshotSchema } from '../src/schemas/simulation';
import { OverviewMetrics } from '../src/features/telemetry/OverviewMetrics';
import { OrdersPage } from '../src/features/orders/OrdersPage';
import { ScheduledOrdersPage } from '../src/features/orders/ScheduledOrdersPage';
import { ReverseKotTimeline } from '../src/features/orders/ReverseKotTimeline';
import * as apiClient from '../src/services/apiClient';
import type { SimulationSnapshot } from '../src/types/simulation';

const baseSnapshot: SimulationSnapshot = {
  sim_time: '2026-12-13T01:00:00+05:30',
  active_algorithm: 'A_STAR',
  riders: [
    {
      rider_id: 'R1',
      lat: 17.52,
      lon: 78.63,
      bearing: 0,
      speed_kmh: 24,
      state: 'IDLE',
      route_version: 1,
      route_coords: [],
      segment_traffic_multipliers: [],
      current_segment_idx: 0,
      segment_progress: 0,
      pooled_order_ids: [],
      live_eta_mins: 0,
      g_cost: 0,
      h_cost: 0,
    },
  ],
  orders: [
    {
      order_id: 'ORD_SCHED_1',
      rider_id: null,
      restaurant: 'Mehfil Biryani',
      food_item: 'Chicken Dum Biryani',
      location: 'Hostel Gate 2',
      restaurant_coords: [17.516483, 78.627252],
      drop_coords: [17.524303, 78.634121],
      state: 'SCHEDULED_HOLD',
      created_at: '2026-12-13T00:45:00+05:30',
      target_time: '2026-12-13T01:45:00+05:30',
      kot_trigger_time: '2026-12-13T01:25:00+05:30',
      kot_fired: false,
      kpt_remaining_mins: 14,
      live_eta_mins: 45,
      freshness_limit_mins: 30,
      freshness_remaining_mins: 30,
      live_pulse_score: null,
      review_tags: [],
      is_pooled: false,
    },
    {
      order_id: 'ORD_CANC_1',
      rider_id: null,
      restaurant: 'Mehfil Biryani',
      food_item: 'Chicken Dum Biryani',
      location: 'Hostel Gate 2',
      restaurant_coords: [17.516483, 78.627252],
      drop_coords: [17.524303, 78.634121],
      state: 'CANCELLED',
      created_at: '2026-12-13T00:40:00+05:30',
      target_time: '2026-12-13T01:40:00+05:30',
      kot_trigger_time: '2026-12-13T01:20:00+05:30',
      kot_fired: false,
      kpt_remaining_mins: 0,
      live_eta_mins: 0,
      freshness_limit_mins: 30,
      freshness_remaining_mins: 30,
      live_pulse_score: null,
      review_tags: [],
      is_pooled: false,
      cancelled_at: '2026-12-13T00:50:00+05:30',
    },
  ],
};

describe('Scheduled Order Cancellation (Phase 8E.1)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('validates CANCELLED state in SimulationSnapshotSchema', () => {
    const parsed = SimulationSnapshotSchema.safeParse(baseSnapshot);
    expect(parsed.success).toBe(true);
  });

  it('excludes CANCELLED orders from active-order metrics', () => {
    render(<OverviewMetrics snapshot={baseSnapshot} />);
    expect(screen.getByText('Active Orders').nextElementSibling?.textContent).toBe('1');
  });

  it('renders Cancel Order for eligible scheduled order and handles confirmation + 409 conflict', async () => {
    vi.spyOn(apiClient, 'fetchOrders').mockResolvedValue({
      orders: baseSnapshot.orders.map((o) => ({
        ...o,
        kpt_total_mins: 14,
        freshness_violated: false,
        pool_id: null,
        executed_algorithm: 'A_STAR',
        rider_coords: null,
        route_coords: [],
        restaurant_id: 'REST_MEHFIL',
        menu_item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
        location_id: 'LOC_HOSTEL_GATE_2',
        campus_zone_id: 'ZONE_NORTH_HOSTELS',
        price_inr: 249,
        dietary_type: 'NON_VEG',
      })),
      total: 2,
      counts: { total: 2, active: 1, scheduled: 1, completed: 0 },
    });

    const cancelSpy = vi
      .spyOn(apiClient, 'cancelOrder')
      .mockRejectedValueOnce(new apiClient.ApiError('CONFLICT', 409, 'Conflict'));

    render(<OrdersPage snapshot={baseSnapshot} initialTab="scheduled" onNavigate={vi.fn()} />);

    const cancelBtn = await screen.findByRole('button', { name: 'Cancel Order' });
    fireEvent.click(cancelBtn);

    expect(screen.getByText('Cancel scheduled order?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Cancellation' }));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith('ORD_SCHED_1');
      expect(
        screen.getByText(
          'Your order can no longer be cancelled because kitchen preparation has started or the cancellation deadline has passed.',
        ),
      ).toBeTruthy();
    });
  });

  it('renders Cancel Order on ScheduledOrdersPage and completes cancellation', async () => {
    const schedOrder = baseSnapshot.orders[0];
    if (!schedOrder) {
      throw new Error('Missing scheduled order fixture');
    }
    vi.spyOn(apiClient, 'fetchOrders').mockResolvedValue({
      orders: [
        {
          ...schedOrder,
          kpt_total_mins: 14,
          freshness_violated: false,
          pool_id: null,
          executed_algorithm: 'A_STAR',
          rider_coords: null,
          route_coords: [],
          restaurant_id: 'REST_MEHFIL',
          menu_item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
          location_id: 'LOC_HOSTEL_GATE_2',
          campus_zone_id: 'ZONE_NORTH_HOSTELS',
          price_inr: 249,
          dietary_type: 'NON_VEG',
          can_cancel: true,
        },
      ],
      total: 1,
      counts: { total: 1, active: 0, scheduled: 1, completed: 0, cancelled: 0 },
    });

    const cancelSpy = vi.spyOn(apiClient, 'cancelOrder').mockResolvedValue({
      success: true,
      order_id: 'ORD_SCHED_1',
      state: 'CANCELLED',
      cancelled_at: '2026-12-13T01:05:00+05:30',
    });

    render(<ScheduledOrdersPage snapshot={baseSnapshot} isStale={false} onNavigate={vi.fn()} />);

    const cancelBtn = await screen.findByRole('button', { name: 'Cancel Order' });
    fireEvent.click(cancelBtn);
    expect(screen.getByText('Cancel scheduled order?')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Cancellation' }));

    await waitFor(() => {
      expect(cancelSpy).toHaveBeenCalledWith('ORD_SCHED_1');
      expect(screen.getByText('Order ORD_SCHED_1 has been cancelled.')).toBeTruthy();
    });
  });

  it('renders terminal Order Cancelled state in ReverseKotTimeline without active countdowns', () => {
    const cancelledOrder = baseSnapshot.orders[1];
    if (!cancelledOrder) {
      throw new Error('Missing cancelled order fixture');
    }
    render(<ReverseKotTimeline order={cancelledOrder} simTime={baseSnapshot.sim_time} />);
    expect(screen.getByText('Order Cancelled')).toBeTruthy();
    expect(
      screen.getByText('Your order has been cancelled and will not be delivered.'),
    ).toBeTruthy();
    expect(screen.queryByText(/Food Preparation Ready/i)).toBeNull();
  });

  it('validates canonical CancelOrderResponseSchema, mixed-state snapshots, and catalogue estimate request', async () => {
    const parsedResp = CancelOrderResponseSchema.safeParse({
      success: true,
      order_id: 'ORD_111',
      state: 'CANCELLED',
      cancelled_at: '2026-12-13T10:30:00+05:30',
      message: 'Cancelled scheduled order ORD_111 and released slot reservations',
    });
    expect(parsedResp.success).toBe(true);

    const firstOrder = baseSnapshot.orders[0];
    if (!firstOrder) throw new Error('Expected firstOrder');
    const mixedSnap: SimulationSnapshot = {
      ...baseSnapshot,
      orders: [
        ...baseSnapshot.orders,
        {
          ...firstOrder,
          order_id: 'ORD_DELIV_1',
          state: 'DELIVERED',
          target_time: null,
          kot_fired: true,
          kpt_remaining_mins: 0,
          live_eta_mins: 0,
          can_cancel: false,
          cancellation_deadline: null,
          cancellation_block_reason: 'Immediate orders cannot be cancelled',
        },
      ],
    };
    expect(SimulationSnapshotSchema.safeParse(mixedSnap).success).toBe(true);

    expect(
      ScheduleEstimateRequestSchema.safeParse({
        restaurant_id: 'REST_MEHFIL',
        menu_item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
        location_id: 'LOC_HOSTEL_GATE_2',
        target_time: '2026-12-13T12:00:00+05:30',
      }).success,
    ).toBe(true);

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          order_id: 'ORD_111',
          state: 'CANCELLED',
          cancelled_at: '2026-12-13T10:30:00+05:30',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    await apiClient.cancelOrder('ORD_111');
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\/orders\/ORD_111\/cancel$/),
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('renders cancelled orders tab without Track Order or active KOT countdowns', async () => {
    vi.spyOn(apiClient, 'fetchOrders').mockResolvedValue({
      orders: baseSnapshot.orders
        .filter((o) => o.state === 'CANCELLED')
        .map((o) => ({
          ...o,
          kpt_total_mins: 14,
          freshness_violated: false,
          pool_id: null,
          executed_algorithm: 'A_STAR',
          rider_coords: null,
          route_coords: [],
          restaurant_id: 'REST_MEHFIL',
          menu_item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
          location_id: 'LOC_HOSTEL_GATE_2',
          campus_zone_id: 'ZONE_NORTH_HOSTELS',
          price_inr: 249,
          dietary_type: 'NON_VEG',
          can_cancel: false,
          cancellation_block_reason: 'Order already cancelled',
        })),
      total: 1,
      counts: { total: 2, active: 0, scheduled: 1, completed: 0, cancelled: 1 },
    });

    render(<OrdersPage snapshot={baseSnapshot} initialTab="cancelled" onNavigate={vi.fn()} />);

    expect(await screen.findByText('ORD_CANC_1')).toBeTruthy();
    expect(screen.getByText('Cancelled At')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Track Order/i })).toBeNull();
  });

  it('attaches the same X-Customer-Session header to cancelOrder as createOrder', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          order_id: 'ORD_SCHED_1',
          state: 'CANCELLED',
          cancelled_at: '2026-12-13T01:05:00+05:30',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await apiClient.cancelOrder('ORD_SCHED_1', { headers: { 'X-Customer-Session': 'spoofed' } });
    const headers = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(headers['X-Customer-Session']).toMatch(/^sess_/);
    expect(headers['X-Customer-Session']).not.toBe('spoofed');
  });
});
