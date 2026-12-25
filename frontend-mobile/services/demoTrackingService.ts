import { getDemonstrationRoute } from '@/data/trackingRoutes';
import { TRACKING_SCENARIOS } from '@/data/trackingScenarios';
import {
  Order,
  OrderStatus,
  OrderTrackingEvent,
  PoolingOrderStatus,
  TrackingScenarioId,
  TrackingSnapshot,
} from '@/models';
import {
  formatISTTimeLabel,
  SchedulingClock,
  systemSchedulingClock,
} from '@/utils';

import { calculateDynamicETA, computeScheduledDeliveryRisk } from './dynamicETAService';
import { calculateRouteProgress } from './routeProgressService';
import { TrackingProvider } from './trackingProvider';

const HANDOVER_MINUTES = 2;
const PICKUP_WAIT_MINUTES = 2;
const RIDER_APPROACH_MINUTES = 6;

const SIMULATED_RIDER_LABELS = [
  'Demo Partner #ZF-R1',
  'Demo Partner #ZF-R2',
  'Demo Partner #ZF-R3',
];

function getDefaultScenarioForOrder(order: Order): TrackingScenarioId {
  if (order.trackingScenarioId) return order.trackingScenarioId;
  if (order.status === 'DELIVERED') return 'delivery_completed';
  if (order.deliveryTiming === 'SCHEDULED' && order.deliveryMode === 'CAMPUS_POOL') {
    return 'scheduled_campus_pool';
  }
  if (order.deliveryTiming === 'SCHEDULED') return 'standard_scheduled';
  if (order.deliveryMode === 'CAMPUS_POOL') return 'immediate_campus_pool';
  return 'normal_immediate';
}

function getFreshnessLimitMinutes(order: Order): number {
  const snapshot = order.schedulingQuoteSnapshot;
  if (snapshot) {
    return Math.max(18, snapshot.timeline.freshnessExposureMinutes + 10);
  }
  return 30;
}

export class DemoTrackingProvider implements TrackingProvider {
  readonly providerName = 'DemoTrackingProvider';

  getTrackingSnapshot(
    order: Order,
    clock: SchedulingClock = systemSchedulingClock,
    scenarioOverride?: TrackingScenarioId,
  ): TrackingSnapshot {
    const nowMs = clock.nowMs();
    const scenarioId = scenarioOverride ?? getDefaultScenarioForOrder(order);
    const scenario = TRACKING_SCENARIOS[scenarioId];

    const route = getDemonstrationRoute(
      order.restaurantId,
      order.deliveryLocation.id,
      scenario.trafficMultiplier,
    );

    const placedMs = Date.parse(order.placedAtIso) || nowMs;
    const isScheduled = order.deliveryTiming === 'SCHEDULED';
    const isCampusPool = order.deliveryMode === 'CAMPUS_POOL';

    const basePrepMinutes =
      order.schedulingQuoteSnapshot?.timeline.prepMinutes ?? 10;
    const effectivePrepMinutes =
      basePrepMinutes + scenario.kitchenDelayMinutes;

    const prepStartMs =
      isScheduled && order.estimatedPrepStartIso
        ? Date.parse(order.estimatedPrepStartIso)
        : placedMs + 30 * 1000; // 30s after confirmation for immediate orders
    const foodReadyMs = prepStartMs + effectivePrepMinutes * 60 * 1000;
    const pickupCompleteMs = foodReadyMs + PICKUP_WAIT_MINUTES * 60 * 1000;

    const weightedTransitSeconds = route.segments.reduce(
      (sum, seg) => sum + seg.baseDurationSeconds * seg.trafficMultiplier,
      0,
    );
    const poolStopMinutes = isCampusPool ? 4 : 0;
    const handoverMs =
      pickupCompleteMs +
      weightedTransitSeconds * 1000 +
      (poolStopMinutes + HANDOVER_MINUTES) * 60 * 1000;

    // Derive status deterministically from timestamps + persisted terminal states
    let derivedStatus: OrderStatus = order.status;
    let poolingStatus: PoolingOrderStatus | undefined = isCampusPool
      ? 'FINDING_COMPATIBLE_ORDERS'
      : undefined;

    if (order.status === 'CANCELLED') {
      derivedStatus = 'CANCELLED';
    } else if (order.status === 'DELIVERED' || scenarioId === 'delivery_completed') {
      derivedStatus = 'DELIVERED';
      if (isCampusPool) poolingStatus = 'DELIVERED';
    } else if (isScheduled && nowMs < prepStartMs) {
      derivedStatus = 'SCHEDULED_HOLD';
      if (isCampusPool) poolingStatus = 'SHARED_DELIVERY_PLANNED';
    } else if (nowMs < prepStartMs) {
      derivedStatus = 'ORDER_CONFIRMED';
      if (isCampusPool) poolingStatus = 'FINDING_COMPATIBLE_ORDERS';
    } else if (nowMs < foodReadyMs) {
      derivedStatus = 'PREPARING';
      if (isCampusPool) poolingStatus = 'PREPARING';
    } else if (nowMs < pickupCompleteMs) {
      derivedStatus = 'READY_FOR_PICKUP';
      if (isCampusPool) poolingStatus = 'RIDER_COLLECTING';
    } else if (nowMs < handoverMs) {
      derivedStatus = 'OUT_FOR_DELIVERY';
      if (isCampusPool) poolingStatus = 'OUT_FOR_DELIVERY';
    } else {
      derivedStatus = 'DELIVERED';
      if (isCampusPool) poolingStatus = 'DELIVERED';
    }

    const elapsedTransitSeconds =
      derivedStatus === 'OUT_FOR_DELIVERY'
        ? Math.max(0, (nowMs - pickupCompleteMs) / 1000)
        : derivedStatus === 'DELIVERED'
          ? weightedTransitSeconds
          : 0;

    const { progress: routeProgress, remainingDurationSeconds } =
      calculateRouteProgress(route, elapsedTransitSeconds);

    const remainingPoolStopMinutes =
      derivedStatus === 'DELIVERED' || derivedStatus === 'CANCELLED'
        ? 0
        : isCampusPool && routeProgress.completionRatio < 0.7
          ? poolStopMinutes
          : 0;

    const etaMinutes = calculateDynamicETA({
      status: derivedStatus,
      nowMs,
      prepStartMs,
      foodReadyMs,
      riderApproachMinutes:
        derivedStatus === 'PREPARING' ? RIDER_APPROACH_MINUTES : 0,
      remainingRouteSeconds: remainingDurationSeconds,
      remainingPoolStopMinutes,
      handoverMinutes:
        derivedStatus === 'DELIVERED' || derivedStatus === 'CANCELLED'
          ? 0
          : HANDOVER_MINUTES,
    });

    const predictedHandoverMs =
      derivedStatus === 'DELIVERED'
        ? order.deliveredAtIso
          ? Date.parse(order.deliveredAtIso)
          : handoverMs
        : nowMs + etaMinutes * 60 * 1000;

    const arrivalStartLabel = formatISTTimeLabel(predictedHandoverMs - 3 * 60 * 1000);
    const arrivalEndLabel = formatISTTimeLabel(predictedHandoverMs + 4 * 60 * 1000);
    const arrivalWindowLabel =
      derivedStatus === 'DELIVERED'
        ? `Delivered at ${formatISTTimeLabel(predictedHandoverMs)}`
        : `${arrivalStartLabel} – ${arrivalEndLabel}`;

    const requestedMs = order.requestedDeliveryIso
      ? Date.parse(order.requestedDeliveryIso)
      : undefined;
    const scheduledRisk =
      isScheduled && requestedMs
        ? computeScheduledDeliveryRisk({
            predictedHandoverMs,
            requestedDeliveryMs: requestedMs,
            isDelivered: derivedStatus === 'DELIVERED',
          })
        : undefined;

    // Post-preparation freshness exposure (never includes cooking duration)
    const freshnessLimitMinutes = getFreshnessLimitMinutes(order);
    const postPrepElapsedMinutes =
      nowMs > foodReadyMs ? (nowMs - foodReadyMs) / 60000 : 0;
    const remainingDeliveryMinutes =
      derivedStatus === 'DELIVERED'
        ? 0
        : remainingDurationSeconds / 60 + remainingPoolStopMinutes + HANDOVER_MINUTES;
    const freshnessExposureMinutes = Math.round(
      postPrepElapsedMinutes + remainingDeliveryMinutes,
    );
    const freshnessAtRisk =
      scenarioId === 'freshness_risk' ||
      freshnessExposureMinutes > freshnessLimitMinutes;

    // Customer-facing banner message (derived from state, never random)
    let bannerMessage = 'Your order is confirmed.';
    if (derivedStatus === 'CANCELLED') {
      bannerMessage = 'This demonstration order was cancelled.';
    } else if (derivedStatus === 'DELIVERED') {
      bannerMessage = 'Your demonstration order has been delivered!';
    } else if (derivedStatus === 'SCHEDULED_HOLD') {
      bannerMessage = `Scheduled: preparation is planned for ${formatISTTimeLabel(prepStartMs)}.`;
    } else if (scenario.kitchenDelayMinutes > 0 && derivedStatus === 'PREPARING') {
      bannerMessage = `Additional preparation time (+${scenario.kitchenDelayMinutes} mins) is expected.`;
    } else if (derivedStatus === 'PREPARING') {
      bannerMessage = 'Your food is being prepared.';
    } else if (derivedStatus === 'READY_FOR_PICKUP') {
      bannerMessage = 'Food is ready; simulated rider is collecting your order.';
    } else if (scenario.trafficMultiplier > 1.2 && derivedStatus === 'OUT_FOR_DELIVERY') {
      bannerMessage = 'Simulated traffic is affecting the estimated arrival.';
    } else if (derivedStatus === 'OUT_FOR_DELIVERY' && routeProgress.completionRatio >= 0.75) {
      bannerMessage = 'Your simulated rider is approaching the campus pickup point.';
    } else if (derivedStatus === 'OUT_FOR_DELIVERY') {
      bannerMessage = 'Your delivery is on its way.';
    }

    const timelineEvents: OrderTrackingEvent[] = [
      {
        id: 'evt-confirmed',
        status: 'ORDER_CONFIRMED',
        title: 'Order confirmed',
        description: `${order.restaurantName} received your prototype order`,
        timestampIso: order.placedAtIso,
        isCompleted: derivedStatus !== 'CANCELLED',
        isCurrent: derivedStatus === 'ORDER_CONFIRMED',
      },
      ...(isScheduled
        ? [
            {
              id: 'evt-scheduled',
              status: 'SCHEDULED_HOLD',
              title: `Preparation planned for ${formatISTTimeLabel(prepStartMs)}`,
              description: 'Timely Ordering schedule active',
              isCompleted: derivedStatus !== 'SCHEDULED_HOLD' && derivedStatus !== 'CANCELLED',
              isCurrent: derivedStatus === 'SCHEDULED_HOLD',
            },
          ]
        : []),
      {
        id: 'evt-preparing',
        status: 'PREPARING',
        title: 'Preparing food',
        description:
          scenario.kitchenDelayMinutes > 0
            ? `Kitchen delay (+${scenario.kitchenDelayMinutes} mins simulated)`
            : 'Kitchen preparation in progress',
        isCompleted:
          derivedStatus === 'READY_FOR_PICKUP' ||
          derivedStatus === 'OUT_FOR_DELIVERY' ||
          derivedStatus === 'DELIVERED',
        isCurrent: derivedStatus === 'PREPARING',
      },
      {
        id: 'evt-pickup',
        status: 'READY_FOR_PICKUP',
        title: isCampusPool ? 'Rider collecting campus orders' : 'Rider pickup',
        description: 'Handover at restaurant counter (simulated)',
        isCompleted:
          derivedStatus === 'OUT_FOR_DELIVERY' || derivedStatus === 'DELIVERED',
        isCurrent: derivedStatus === 'READY_FOR_PICKUP',
      },
      {
        id: 'evt-transit',
        status: 'OUT_FOR_DELIVERY',
        title: isCampusPool ? 'Out for campus delivery (Pooled)' : 'Out for delivery',
        description: `Heading to ${order.deliveryLocation.label}`,
        isCompleted: derivedStatus === 'DELIVERED',
        isCurrent: derivedStatus === 'OUT_FOR_DELIVERY',
      },
      {
        id: 'evt-delivered',
        status: 'DELIVERED',
        title: 'Delivered (Demo)',
        description: `Completed at ${order.deliveryLocation.label}`,
        timestampIso:
          derivedStatus === 'DELIVERED'
            ? order.deliveredAtIso ?? new Date(predictedHandoverMs).toISOString()
            : undefined,
        isCompleted: derivedStatus === 'DELIVERED',
        isCurrent: derivedStatus === 'DELIVERED',
      },
    ];

    const riderIdx =
      order.id.charCodeAt(order.id.length - 1) % SIMULATED_RIDER_LABELS.length;

    return {
      orderId: order.id,
      status: derivedStatus,
      poolingStatus,
      etaMinutes,
      arrivalWindowLabel,
      bannerMessage,
      scheduledRisk,
      freshnessExposureMinutes,
      freshnessLimitMinutes,
      freshnessAtRisk,
      route,
      routeProgress,
      timelineEvents,
      isCompleted: derivedStatus === 'DELIVERED',
      deliveredAtIso:
        derivedStatus === 'DELIVERED'
          ? order.deliveredAtIso ?? new Date(predictedHandoverMs).toISOString()
          : undefined,
      reviewEligible: derivedStatus === 'DELIVERED',
      scenarioId,
      simulatedRiderLabel: SIMULATED_RIDER_LABELS[riderIdx],
      isDemoData: true,
    };
  }
}

export const demoTrackingService = new DemoTrackingProvider();
