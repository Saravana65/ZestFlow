import { CustomizedCartItem } from './cart';
import { CampusLocation } from './location';
import { Restaurant } from './restaurant';

export type DeliveryModeType = 'STANDARD' | 'CAMPUS_POOL';

export type DeliveryTimingType = 'IMMEDIATE' | 'SCHEDULED';

export type PoolingEligibilityStatus =
  | 'ELIGIBLE'
  | 'CHECKING'
  | 'NO_COMPATIBLE_ORDERS'
  | 'LOCATION_NOT_SUPPORTED'
  | 'FRESHNESS_CONSTRAINT'
  | 'RIDER_CAPACITY_REACHED'
  | 'DELIVERY_TIME_CONSTRAINT'
  | 'QUOTE_EXPIRED'
  | 'UNAVAILABLE';

export type PoolingScenarioId =
  | 'eligible_pool'
  | 'no_compatible_orders'
  | 'freshness_constraint'
  | 'rider_capacity_reached'
  | 'unsupported_location'
  | 'cart_changed'
  | 'location_changed'
  | 'quote_expired';

export type PoolingOrderStatus =
  | 'FINDING_COMPATIBLE_ORDERS'
  | 'SHARED_DELIVERY_PLANNED'
  | 'PREPARING'
  | 'RIDER_COLLECTING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED';

export interface PoolingQuote {
  quoteId: string;
  createdAtIso: string;
  expiresAtIso: string;
  restaurantId: string;
  campusLocationId: string;
  cartFingerprint: string;
  eligibility: PoolingEligibilityStatus;
  eligibilityTitle: string;
  eligibilityMessage: string;
  standardDeliveryFeePaise: number;
  pooledDeliveryFeePaise: number;
  estimatedSavingsPaise: number;
  standardEtaMin: number;
  standardEtaMax: number;
  pooledEtaMin: number;
  pooledEtaMax: number;
  additionalWaitMinutes: number;
  mostRestrictiveFreshnessMinutes: number;
  maxRiderCapacity: number;
  simulatedCandidateOrderCount: number;
  scenarioId: PoolingScenarioId;
  isDemoData: true;
}

export interface PoolingQuoteRequest {
  restaurant: Restaurant;
  items: CustomizedCartItem[];
  deliveryLocation: CampusLocation;
  deliveryTiming?: DeliveryTimingType;
  requestedDeliveryIso?: string;
  scenarioOverride?: PoolingScenarioId;
}
