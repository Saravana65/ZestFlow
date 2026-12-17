import { getDemonstrationRoute, TRACKING_SCENARIO_LIST } from '@/data';
import { demoOrders } from '@/data/demoData';
import { Order } from '@/models';
import {
  calculateDynamicETA,
  calculateRouteProgress,
  computeScheduledDeliveryRisk,
  demoTrackingService,
} from '@/services';
import { useOrderStore } from '@/stores';
import {
  createAcceleratedClock,
  createFixedClock,
  epochMsToISTIso,
  istDateTimeToEpochMs,
} from '@/utils';

function makeActiveOrder(overrides: Partial<Order> = {}): Order {
  const placedMs = istDateTimeToEpochMs(2026, 12, 16, 12, 0);
  return {
    ...demoOrders[0],
    id: 'ZF-TRACK-01',
    submissionAttemptId: 'ATT-TRACK-01',
    status: 'ORDER_CONFIRMED',
    placedAtIso: new Date(placedMs).toISOString(),
    deliveredAtIso: undefined,
    deliveryMode: 'STANDARD',
    deliveryTiming: 'IMMEDIATE',
    ...overrides,
  };
}

describe('Phase 12: Live Tracking, Route Progress & Dynamic ETA Engine', () => {
  beforeEach(() => {
    useOrderStore.getState().resetOrders();
  });

  it('defines at least 14 deterministic tracking scenarios', () => {
    expect(TRACKING_SCENARIO_LIST.length).toBeGreaterThanOrEqual(14);
  });

  it('interpolates schematic route progress deterministically and caps at completion', () => {
    const route = getDemonstrationRoute('rest-1', 'loc-1', 1);
    const start = calculateRouteProgress(route, 0);
    expect(start.progress.completionRatio).toBe(0);
    expect(start.progress.isCompleted).toBe(false);
    expect(start.progress.remainingDistanceMeters).toBe(route.totalDistanceMeters);

    const mid = calculateRouteProgress(route, route.baseTotalDurationSeconds / 2);
    expect(mid.progress.completionRatio).toBeGreaterThan(0.2);
    expect(mid.progress.completionRatio).toBeLessThan(0.95);
    expect(typeof mid.progress.riderHeadingDeg).toBe('number');

    const end = calculateRouteProgress(route, route.baseTotalDurationSeconds + 500);
    expect(end.progress.completionRatio).toBe(1);
    expect(end.progress.isCompleted).toBe(true);
    expect(end.progress.remainingDistanceMeters).toBe(0);
  });

  it('progresses an immediate order through confirmed, preparing, pickup, out for delivery, and delivered', () => {
    const order = makeActiveOrder();
    const placedMs = Date.parse(order.placedAtIso);

    const preparing = demoTrackingService.getTrackingSnapshot(
      order,
      createFixedClock(placedMs + 2 * 60 * 1000),
    );
    expect(preparing.status).toBe('PREPARING');
    expect(preparing.etaMinutes).toBeGreaterThan(0);

    const pickup = demoTrackingService.getTrackingSnapshot(
      order,
      createFixedClock(placedMs + 11 * 60 * 1000),
    );
    expect(pickup.status).toBe('READY_FOR_PICKUP');

    const transit = demoTrackingService.getTrackingSnapshot(
      order,
      createFixedClock(placedMs + 14 * 60 * 1000),
    );
    expect(transit.status).toBe('OUT_FOR_DELIVERY');
    expect(transit.routeProgress.completionRatio).toBeGreaterThan(0);

    const delivered = demoTrackingService.getTrackingSnapshot(
      order,
      createFixedClock(placedMs + 45 * 60 * 1000),
    );
    expect(delivered.status).toBe('DELIVERED');
    expect(delivered.etaMinutes).toBe(0);
    expect(delivered.reviewEligible).toBe(true);
  });

  it('keeps scheduled orders in SCHEDULED_HOLD until preparation trigger time', () => {
    const prepStartMs = istDateTimeToEpochMs(2026, 12, 16, 12, 25);
    const requestedMs = istDateTimeToEpochMs(2026, 12, 16, 13, 0);
    const order = makeActiveOrder({
      id: 'ZF-TRACK-SCHED-01',
      status: 'SCHEDULED_HOLD',
      deliveryTiming: 'SCHEDULED',
      estimatedPrepStartIso: epochMsToISTIso(prepStartMs),
      requestedDeliveryIso: epochMsToISTIso(requestedMs),
    });

    const beforePrep = demoTrackingService.getTrackingSnapshot(
      order,
      createFixedClock(istDateTimeToEpochMs(2026, 12, 16, 12, 10)),
    );
    expect(beforePrep.status).toBe('SCHEDULED_HOLD');
    expect(beforePrep.scheduledRisk).toBe('on_track');

    const duringPrep = demoTrackingService.getTrackingSnapshot(
      order,
      createFixedClock(istDateTimeToEpochMs(2026, 12, 16, 12, 30)),
    );
    expect(duringPrep.status).toBe('PREPARING');
  });

  it('increases ETA under heavy traffic and kitchen delay scenarios and flags scheduled risk', () => {
    const order = makeActiveOrder();
    const placedMs = Date.parse(order.placedAtIso);
    const transitClock = createFixedClock(placedMs + 14 * 60 * 1000);

    const normal = demoTrackingService.getTrackingSnapshot(
      order,
      transitClock,
      'normal_immediate',
    );
    const heavy = demoTrackingService.getTrackingSnapshot(
      order,
      transitClock,
      'heavy_traffic',
    );
    expect(heavy.etaMinutes).toBeGreaterThan(normal.etaMinutes);

    const kitchenDelay = demoTrackingService.getTrackingSnapshot(
      order,
      createFixedClock(placedMs + 12 * 60 * 1000),
      'kitchen_delay',
    );
    expect(kitchenDelay.status).toBe('PREPARING');
    expect(kitchenDelay.bannerMessage).toContain('+10 mins');

    const riskLate = computeScheduledDeliveryRisk({
      predictedHandoverMs: placedMs + 80 * 60 * 1000,
      requestedDeliveryMs: placedMs + 60 * 60 * 1000,
      isDelivered: false,
    });
    expect(riskLate).toBe('expected_late');
  });

  it('calculates ETA dynamically without negative values and supports accelerated clock pause/resume', () => {
    expect(
      calculateDynamicETA({
        status: 'DELIVERED',
        nowMs: 1000,
        prepStartMs: 0,
        foodReadyMs: 500,
        riderApproachMinutes: 0,
        remainingRouteSeconds: 0,
        remainingPoolStopMinutes: 0,
        handoverMinutes: 0,
      }),
    ).toBe(0);

    const accel = createAcceleratedClock(1_700_000_000_000, 10);
    accel.pause();
    const pausedTime = accel.nowMs();
    accel.advanceByMs(60_000);
    expect(accel.nowMs()).toBe(pausedTime + 60_000);
    accel.resume();
    expect(accel.getSpeed()).toBe(10);
  });

  it('supports multiple independent active orders and idempotent delivery completion persistence', async () => {
    const orderA = makeActiveOrder({ id: 'ZF-MULTI-A', submissionAttemptId: 'ATT-MA' });
    const orderB = makeActiveOrder({
      id: 'ZF-MULTI-B',
      submissionAttemptId: 'ATT-MB',
      deliveryMode: 'CAMPUS_POOL',
    });

    await useOrderStore.getState().addOrder(orderA);
    await useOrderStore.getState().addOrder(orderB);

    const clock = createFixedClock(Date.parse(orderA.placedAtIso) + 14 * 60 * 1000);
    const snapA = demoTrackingService.getTrackingSnapshot(orderA, clock);
    const snapB = demoTrackingService.getTrackingSnapshot(orderB, clock);

    expect(snapA.poolingStatus).toBeUndefined();
    expect(snapB.poolingStatus).toBe('OUT_FOR_DELIVERY');

    useOrderStore.getState().markOrderDelivered(orderA.id, '2026-12-16T12:35:00+05:30');
    useOrderStore.getState().markOrderDelivered(orderA.id, '2026-12-16T12:40:00+05:30');

    const stored = useOrderStore.getState().getOrderById(orderA.id)!;
    expect(stored.status).toBe('DELIVERED');
    expect(stored.deliveredAtIso).toBe('2026-12-16T12:35:00+05:30');
    expect(useOrderStore.getState().isOrderEligibleForReview(orderA.id)).toBe(true);
  });
});
