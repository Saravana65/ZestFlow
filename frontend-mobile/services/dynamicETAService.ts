import { OrderStatus, ScheduledDeliveryRisk } from '@/models';

export interface DynamicETAInput {
  status: OrderStatus;
  nowMs: number;
  prepStartMs: number;
  foodReadyMs: number;
  riderApproachMinutes: number;
  remainingRouteSeconds: number;
  remainingPoolStopMinutes: number;
  handoverMinutes: number;
}

export function calculateDynamicETA(input: DynamicETAInput): number {
  if (input.status === 'DELIVERED' || input.status === 'CANCELLED') {
    return 0;
  }

  const remainingTransitMinutes = input.remainingRouteSeconds / 60;
  const deliveryTailMinutes =
    remainingTransitMinutes +
    Math.max(0, input.remainingPoolStopMinutes) +
    Math.max(0, input.handoverMinutes);

  if (input.status === 'SCHEDULED_HOLD') {
    const untilPrepMinutes = Math.max(
      0,
      (input.prepStartMs - input.nowMs) / 60000,
    );
    const prepMinutes = Math.max(
      0,
      (input.foodReadyMs - input.prepStartMs) / 60000,
    );
    return Math.max(
      1,
      Math.ceil(
        untilPrepMinutes +
          Math.max(prepMinutes, input.riderApproachMinutes) +
          deliveryTailMinutes,
      ),
    );
  }

  if (input.status === 'ORDER_PLACED' || input.status === 'ORDER_CONFIRMED' || input.status === 'PREPARING') {
    const remainingPrepMinutes = Math.max(
      0,
      (input.foodReadyMs - input.nowMs) / 60000,
    );
    return Math.max(
      1,
      Math.ceil(
        Math.max(remainingPrepMinutes, input.riderApproachMinutes) +
          deliveryTailMinutes,
      ),
    );
  }

  if (input.status === 'READY_FOR_PICKUP') {
    return Math.max(1, Math.ceil(deliveryTailMinutes + 1));
  }

  // OUT_FOR_DELIVERY
  return Math.max(1, Math.ceil(deliveryTailMinutes));
}

export function computeScheduledDeliveryRisk(params: {
  predictedHandoverMs: number;
  requestedDeliveryMs: number;
  isDelivered: boolean;
}): ScheduledDeliveryRisk {
  if (params.isDelivered) {
    return 'delivered';
  }
  const delayMinutes =
    (params.predictedHandoverMs - params.requestedDeliveryMs) / 60000;
  if (delayMinutes <= 5) {
    return 'on_track';
  }
  if (delayMinutes <= 12) {
    return 'possible_delay';
  }
  return 'expected_late';
}
