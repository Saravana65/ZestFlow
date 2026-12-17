import { CustomizedCartItem } from './cart';
import { CampusLocation } from './location';
import { DeliveryModeType, DeliveryTimingType } from './pooling';
import { Restaurant } from './restaurant';

export type SchedulingEligibility =
  | 'ELIGIBLE'
  | 'CHECKING'
  | 'TIME_IN_PAST'
  | 'INSUFFICIENT_LEAD_TIME'
  | 'RESTAURANT_CLOSED'
  | 'SLOT_UNAVAILABLE'
  | 'CAPACITY_REACHED'
  | 'LOCATION_NOT_SUPPORTED'
  | 'FRESHNESS_CONSTRAINT'
  | 'POOLING_NOT_COMPATIBLE'
  | 'OUTSIDE_SCHEDULING_HORIZON'
  | 'QUOTE_EXPIRED'
  | 'UNAVAILABLE';

export type SchedulingScenarioId =
  | 'standard_scheduled_success'
  | 'lunch_break_success'
  | 'scheduled_pool_success'
  | 'time_in_past'
  | 'insufficient_lead_time'
  | 'restaurant_closed'
  | 'slot_capacity_reached'
  | 'unsupported_location'
  | 'freshness_constraint'
  | 'scheduled_pool_incompatible'
  | 'quote_expired'
  | 'next_day_midnight_rollover'
  | 'simulated_prep_delay';

export interface EstimatedArrivalWindow {
  startIso: string;
  endIso: string;
  label: string;
}

export interface PreparationTimeline {
  kotTriggerIso: string;
  foodReadyIso: string;
  riderApproachStartIso: string;
  riderPickupIso: string;
  deliveryHandoverIso: string;
  prepMinutes: number;
  riderApproachMinutes: number;
  transitMinutes: number;
  handoverMinutes: number;
  bufferMinutes: number;
  totalLeadTimeMinutes: number;
  freshnessExposureMinutes: number;
}

export interface DeliverySlot {
  slotId: string;
  dateKey: string;
  requestedArrivalIso: string;
  displayLabel: string;
  arrivalWindow: EstimatedArrivalWindow;
  available: boolean;
  eligibility: SchedulingEligibility;
  eligibilityReason: string;
  remainingCapacity: number;
  maxCapacity: number;
}

export interface LunchBreakPreset {
  id: string;
  label: string;
  subtitle: string;
  hour: number;
  minute: number;
}

export interface SchedulingQuote {
  quoteId: string;
  restaurantId: string;
  campusLocationId: string;
  cartFingerprint: string;
  deliveryMode: DeliveryModeType;
  deliveryTiming: DeliveryTimingType;
  requestedDeliveryIso: string;
  dateKey: string;
  slotId: string;
  arrivalWindow: EstimatedArrivalWindow;
  timeline: PreparationTimeline;
  createdAtIso: string;
  expiresAtIso: string;
  eligibility: SchedulingEligibility;
  eligibilityTitle: string;
  eligibilityMessage: string;
  schedulingFeePaise: number;
  earliestFeasibleIso?: string;
  scenarioId: SchedulingScenarioId;
  isDemoData: true;
}

export type SchedulingQuoteSnapshot = SchedulingQuote;

export interface ScheduledDeliveryDraft {
  deliveryTiming: DeliveryTimingType;
  selectedDateKey: string;
  selectedSlotId: string | null;
  requestedDeliveryIso: string | null;
  lunchBreakPresetId: string | null;
}

export interface SchedulingQuoteRequest {
  restaurant: Restaurant;
  items: CustomizedCartItem[];
  deliveryLocation: CampusLocation;
  deliveryMode: DeliveryModeType;
  requestedDeliveryIso: string;
  slotId?: string;
  scenarioOverride?: SchedulingScenarioId;
}
