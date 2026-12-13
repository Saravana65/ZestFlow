import type { AlgorithmMode, OrderState, RiderState } from '../types/simulation';

export function formatAlgorithmLabel(algorithm: AlgorithmMode): string {
  return algorithm === 'A_STAR' ? 'A* Search' : 'Greedy Best-First Search';
}

export function formatOrderStateLabel(state: OrderState): string {
  switch (state) {
    case 'SCHEDULED_HOLD':
      return 'Scheduled';
    case 'KOT_FIRED_PREPARING':
      return 'Preparing in Kitchen';
    case 'RIDER_WAITING_AT_RESTAURANT':
      return 'Rider at Restaurant';
    case 'OUT_FOR_DELIVERY':
      return 'Out for Delivery';
    case 'DELIVERED':
      return 'Delivered';
    case 'CANCELLED':
      return 'Cancelled';
  }
}

export function formatRiderStateLabel(state: RiderState): string {
  switch (state) {
    case 'IDLE':
      return 'Available';
    case 'EN_ROUTE_TO_PICKUP':
      return 'Heading to Restaurant';
    case 'RIDER_WAITING_AT_RESTAURANT':
      return 'Waiting at Restaurant';
    case 'OUT_FOR_DELIVERY':
      return 'Delivering Order';
  }
}

export function formatSimClock(isoTimestamp: string | undefined): string {
  if (!isoTimestamp) {
    return '--:--:--';
  }
  const timePart = isoTimestamp.split('T')[1];
  if (!timePart) {
    return '--:--:--';
  }
  return timePart.slice(0, 8);
}

export function formatMinutes(value: number): string {
  return `${value.toFixed(1)} min`;
}

export function formatInr(amount: number): string {
  return `₹${amount.toFixed(0)}`;
}
