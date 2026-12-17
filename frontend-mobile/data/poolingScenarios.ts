import { PoolingEligibilityStatus, PoolingScenarioId } from '@/models';

export interface PoolingScenarioDefinition {
  id: PoolingScenarioId;
  label: string;
  eligibility: PoolingEligibilityStatus;
  title: string;
  message: string;
  pooledDeliveryFeePaise: number;
  additionalWaitMinutes: number;
  simulatedCandidateOrderCount: number;
  maxRiderCapacity: number;
  isDemoData: true;
}

export const POOLING_SCENARIOS: Record<PoolingScenarioId, PoolingScenarioDefinition> = {
  eligible_pool: {
    id: 'eligible_pool',
    label: 'Scenario A: Eligible Campus Pool',
    eligibility: 'ELIGIBLE',
    title: 'Campus Pool is available for this order.',
    message:
      'Share a delivery with compatible demonstration orders heading towards your campus pickup point.',
    pooledDeliveryFeePaise: 1500, // ₹15 vs ₹35 standard -> Save ₹20
    additionalWaitMinutes: 6,
    simulatedCandidateOrderCount: 2,
    maxRiderCapacity: 3,
    isDemoData: true,
  },
  no_compatible_orders: {
    id: 'no_compatible_orders',
    label: 'Scenario B: No Compatible Orders',
    eligibility: 'NO_COMPATIBLE_ORDERS',
    title: 'No compatible demonstration deliveries are available.',
    message:
      'There are no matching campus orders in this window. Standard delivery remains available.',
    pooledDeliveryFeePaise: 3500,
    additionalWaitMinutes: 0,
    simulatedCandidateOrderCount: 0,
    maxRiderCapacity: 3,
    isDemoData: true,
  },
  freshness_constraint: {
    id: 'freshness_constraint',
    label: 'Scenario C: Freshness Constraint',
    eligibility: 'FRESHNESS_CONSTRAINT',
    title: 'This food is best delivered without additional stops.',
    message:
      'Your cart includes temperature-sensitive items that need direct delivery to stay fresh.',
    pooledDeliveryFeePaise: 3500,
    additionalWaitMinutes: 0,
    simulatedCandidateOrderCount: 1,
    maxRiderCapacity: 3,
    isDemoData: true,
  },
  rider_capacity_reached: {
    id: 'rider_capacity_reached',
    label: 'Scenario D: Rider Capacity Reached',
    eligibility: 'RIDER_CAPACITY_REACHED',
    title: 'Shared delivery capacity is currently unavailable in this scenario.',
    message:
      'The simulated campus rider already carries the maximum of 3 compatible orders.',
    pooledDeliveryFeePaise: 3500,
    additionalWaitMinutes: 0,
    simulatedCandidateOrderCount: 3,
    maxRiderCapacity: 3,
    isDemoData: true,
  },
  unsupported_location: {
    id: 'unsupported_location',
    label: 'Scenario E: Unsupported Location',
    eligibility: 'LOCATION_NOT_SUPPORTED',
    title: 'Campus Pool is not supported at the selected location.',
    message:
      'Choose a supported campus gate, hostel, or academic block, or continue with Standard Delivery.',
    pooledDeliveryFeePaise: 3500,
    additionalWaitMinutes: 0,
    simulatedCandidateOrderCount: 0,
    maxRiderCapacity: 3,
    isDemoData: true,
  },
  cart_changed: {
    id: 'cart_changed',
    label: 'Scenario F: Cart Changed',
    eligibility: 'QUOTE_EXPIRED',
    title: 'Your delivery estimate has changed. Please review your options.',
    message:
      'Your cart contents changed after the previous quote. Review the updated delivery options.',
    pooledDeliveryFeePaise: 1500,
    additionalWaitMinutes: 6,
    simulatedCandidateOrderCount: 1,
    maxRiderCapacity: 3,
    isDemoData: true,
  },
  location_changed: {
    id: 'location_changed',
    label: 'Scenario G: Location Changed',
    eligibility: 'QUOTE_EXPIRED',
    title: 'Your delivery location changed. Please review your options.',
    message:
      'Your campus pickup location changed, so we refreshed your delivery estimate.',
    pooledDeliveryFeePaise: 1500,
    additionalWaitMinutes: 6,
    simulatedCandidateOrderCount: 1,
    maxRiderCapacity: 3,
    isDemoData: true,
  },
  quote_expired: {
    id: 'quote_expired',
    label: 'Scenario H: Quote Expired',
    eligibility: 'QUOTE_EXPIRED',
    title: 'Your delivery estimate has changed. Please review your options.',
    message:
      'The previous Campus Pool quote expired. Please review the refreshed quote before placing your order.',
    pooledDeliveryFeePaise: 2000,
    additionalWaitMinutes: 8,
    simulatedCandidateOrderCount: 1,
    maxRiderCapacity: 3,
    isDemoData: true,
  },
};

export const POOLING_SCENARIO_LIST: PoolingScenarioDefinition[] =
  Object.values(POOLING_SCENARIOS);
