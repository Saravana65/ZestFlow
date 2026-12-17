import { SCHEDULING_SCENARIOS } from '@/data/schedulingScenarios';
import {
  DeliverySlot,
  PreparationTimeline,
  Restaurant,
  SchedulingEligibility,
  SchedulingQuote,
  SchedulingQuoteRequest,
  SchedulingScenarioId,
} from '@/models';
import {
  epochMsToISTIso,
  formatISTTimeLabel,
  getISTDateParts,
  istDateTimeToEpochMs,
  MAX_SCHEDULING_HORIZON_DAYS,
  parseDateKey,
  SchedulingClock,
  systemSchedulingClock,
} from '@/utils';

import {
  buildCartFingerprint,
  getMostRestrictiveFreshnessMinutes,
  isLocationPoolingSupported,
} from './demoPoolingService';
import { SchedulingQuoteProvider } from './schedulingQuoteProvider';

export const SCHEDULING_QUOTE_TTL_MS = 5 * 60 * 1000;
export const DEFAULT_SLOT_INTERVAL_MINUTES = 15;
const RIDER_APPROACH_MINUTES = 8;
const GATE_HANDOVER_MINUTES = 3;
const OPERATIONAL_BUFFER_MINUTES = 2;
const POOL_EXTRA_STOP_MINUTES = 6;
const DEFAULT_MAX_SLOT_CAPACITY = 6;

function parseHHMM(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

/**
 * Evaluates whether a given IST epoch timestamp falls within restaurant operating hours,
 * supporting both same-day (e.g. 08:00-23:00) and overnight (e.g. 18:00-02:00) schedules.
 */
export function isTimestampWithinOperatingHours(
  restaurant: Restaurant,
  epochMs: number,
): boolean {
  const hours = restaurant.operatingHours;
  if (!hours) return true;

  const openMins = parseHHMM(hours.opensAt);
  const closeMins = parseHHMM(hours.closesAt);
  if (openMins === null || closeMins === null) return true;

  const { hour, minute } = getISTDateParts(epochMs);
  const currentMins = hour * 60 + minute;

  if (openMins <= closeMins) {
    return currentMins >= openMins && currentMins <= closeMins;
  }
  // Overnight window (e.g. 18:00 to 02:00)
  return currentMins >= openMins || currentMins <= closeMins;
}

function roundUpToSlotMs(epochMs: number, intervalMinutes: number): number {
  const intervalMs = intervalMinutes * 60 * 1000;
  return Math.ceil(epochMs / intervalMs) * intervalMs;
}

export function buildPreparationTimeline(params: {
  restaurant: Restaurant;
  items: SchedulingQuoteRequest['items'];
  requestedDeliveryMs: number;
  deliveryMode: SchedulingQuoteRequest['deliveryMode'];
  extraPrepDelayMinutes?: number;
}): PreparationTimeline {
  const basePrep = params.items.reduce(
    (max, line) => Math.max(max, line.foodItem.preparationMinutes ?? 12),
    10,
  );
  const prepMinutes = basePrep + (params.extraPrepDelayMinutes ?? 0);
  const riderApproachMinutes = RIDER_APPROACH_MINUTES;
  const transitMinutes = Math.max(
    6,
    Math.min(14, Math.round((params.restaurant.distanceKm ?? 2.5) * 2.5)),
  );
  const poolStopMinutes =
    params.deliveryMode === 'CAMPUS_POOL' ? POOL_EXTRA_STOP_MINUTES : 0;
  const handoverMinutes = GATE_HANDOVER_MINUTES + poolStopMinutes;
  const bufferMinutes = OPERATIONAL_BUFFER_MINUTES;

  // Overlap between kitchen preparation and rider approach:
  // Lead Time = max(Kitchen Preparation, Rider Approach) + Transit + Handover + Buffer
  const totalLeadTimeMinutes =
    Math.max(prepMinutes, riderApproachMinutes) +
    transitMinutes +
    handoverMinutes +
    bufferMinutes;

  const kotTriggerMs =
    params.requestedDeliveryMs - totalLeadTimeMinutes * 60 * 1000;
  const foodReadyMs = kotTriggerMs + prepMinutes * 60 * 1000;
  const riderPickupMs =
    params.requestedDeliveryMs - (transitMinutes + handoverMinutes) * 60 * 1000;
  const riderApproachStartMs =
    riderPickupMs - riderApproachMinutes * 60 * 1000;
  const deliveryHandoverMs = params.requestedDeliveryMs;

  // Post-preparation freshness exposure = handoverTime - foodReadyTime
  const freshnessExposureMinutes = Math.max(
    0,
    Math.round((deliveryHandoverMs - foodReadyMs) / (60 * 1000)),
  );

  return {
    kotTriggerIso: epochMsToISTIso(kotTriggerMs),
    foodReadyIso: epochMsToISTIso(foodReadyMs),
    riderApproachStartIso: epochMsToISTIso(riderApproachStartMs),
    riderPickupIso: epochMsToISTIso(riderPickupMs),
    deliveryHandoverIso: epochMsToISTIso(deliveryHandoverMs),
    prepMinutes,
    riderApproachMinutes,
    transitMinutes,
    handoverMinutes,
    bufferMinutes,
    totalLeadTimeMinutes,
    freshnessExposureMinutes,
  };
}

export class DemoSchedulingQuoteProvider implements SchedulingQuoteProvider {
  readonly providerName = 'DemoSchedulingQuoteProvider';

  generateQuote(
    request: SchedulingQuoteRequest,
    clock: SchedulingClock = systemSchedulingClock,
    existingOrdersForSlot = 0,
  ): SchedulingQuote {
    const nowMs = clock.nowMs();
    const requestedMs = Date.parse(request.requestedDeliveryIso);
    const scenarioOverride = request.scenarioOverride;
    const scenarioDef = scenarioOverride
      ? SCHEDULING_SCENARIOS[scenarioOverride]
      : undefined;

    const timeline = buildPreparationTimeline({
      restaurant: request.restaurant,
      items: request.items,
      requestedDeliveryMs: Number.isNaN(requestedMs) ? nowMs : requestedMs,
      deliveryMode: request.deliveryMode,
      extraPrepDelayMinutes: scenarioDef?.extraPrepDelayMinutes ?? 0,
    });

    const earliestFeasibleRawMs =
      nowMs + timeline.totalLeadTimeMinutes * 60 * 1000;
    const earliestFeasibleMs = roundUpToSlotMs(
      earliestFeasibleRawMs,
      DEFAULT_SLOT_INTERVAL_MINUTES,
    );
    const earliestFeasibleIso = epochMsToISTIso(earliestFeasibleMs);

    const reqParts = getISTDateParts(
      Number.isNaN(requestedMs) ? earliestFeasibleMs : requestedMs,
    );
    const slotId =
      request.slotId ??
      `SLOT-${reqParts.dateKey}-${String(reqParts.hour).padStart(2, '0')}${String(reqParts.minute).padStart(2, '0')}`;

    const windowStartIso = epochMsToISTIso(
      (Number.isNaN(requestedMs) ? earliestFeasibleMs : requestedMs) -
        5 * 60 * 1000,
    );
    const windowEndIso = epochMsToISTIso(
      (Number.isNaN(requestedMs) ? earliestFeasibleMs : requestedMs) +
        5 * 60 * 1000,
    );

    const fingerprint = buildCartFingerprint(
      request.restaurant.id,
      request.items,
      request.deliveryLocation.id,
      'SCHEDULED',
      request.requestedDeliveryIso,
    );

    let scenarioId: SchedulingScenarioId =
      scenarioOverride ??
      (request.deliveryMode === 'CAMPUS_POOL'
        ? 'scheduled_pool_success'
        : 'standard_scheduled_success');
    let eligibility: SchedulingEligibility =
      scenarioDef?.eligibility ?? 'ELIGIBLE';
    let title =
      scenarioDef?.title ?? SCHEDULING_SCENARIOS[scenarioId].title;
    let message =
      scenarioDef?.message ?? SCHEDULING_SCENARIOS[scenarioId].message;

    // Deterministic rule evaluation when no explicit rejection scenario override forces another state
    if (!scenarioOverride || scenarioDef?.eligibility === 'ELIGIBLE') {
      const maxHorizonMs =
        nowMs + MAX_SCHEDULING_HORIZON_DAYS * 24 * 60 * 60 * 1000;
      const kotTriggerMs = Date.parse(timeline.kotTriggerIso);
      const riderPickupMs = Date.parse(timeline.riderPickupIso);
      const mostRestrictiveFreshness = getMostRestrictiveFreshnessMinutes(
        request.items,
      );

      if (!isLocationPoolingSupported(request.deliveryLocation) && request.deliveryLocation.category === 'device_gps') {
        scenarioId = 'unsupported_location';
        eligibility = 'LOCATION_NOT_SUPPORTED';
        title = SCHEDULING_SCENARIOS.unsupported_location.title;
        message = SCHEDULING_SCENARIOS.unsupported_location.message;
      } else if (Number.isNaN(requestedMs) || requestedMs <= nowMs) {
        scenarioId = 'time_in_past';
        eligibility = 'TIME_IN_PAST';
        title = SCHEDULING_SCENARIOS.time_in_past.title;
        message = SCHEDULING_SCENARIOS.time_in_past.message;
      } else if (requestedMs > maxHorizonMs) {
        scenarioId = 'insufficient_lead_time';
        eligibility = 'OUTSIDE_SCHEDULING_HORIZON';
        title = 'Selected date is beyond the 7-day scheduling window.';
        message = 'Please choose a delivery date within the next 7 days.';
      } else if (kotTriggerMs < nowMs) {
        scenarioId = 'insufficient_lead_time';
        eligibility = 'INSUFFICIENT_LEAD_TIME';
        title = SCHEDULING_SCENARIOS.insufficient_lead_time.title;
        message = `Selected time is too soon. Choose a delivery time from ${formatISTTimeLabel(earliestFeasibleMs)} onward.`;
      } else if (
        !isTimestampWithinOperatingHours(request.restaurant, kotTriggerMs) ||
        !isTimestampWithinOperatingHours(request.restaurant, riderPickupMs)
      ) {
        scenarioId = 'restaurant_closed';
        eligibility = 'RESTAURANT_CLOSED';
        title = SCHEDULING_SCENARIOS.restaurant_closed.title;
        message = SCHEDULING_SCENARIOS.restaurant_closed.message;
      } else if (existingOrdersForSlot >= DEFAULT_MAX_SLOT_CAPACITY) {
        scenarioId = 'slot_capacity_reached';
        eligibility = 'CAPACITY_REACHED';
        title = SCHEDULING_SCENARIOS.slot_capacity_reached.title;
        message = SCHEDULING_SCENARIOS.slot_capacity_reached.message;
      } else if (
        mostRestrictiveFreshness < timeline.freshnessExposureMinutes
      ) {
        scenarioId =
          request.deliveryMode === 'CAMPUS_POOL'
            ? 'scheduled_pool_incompatible'
            : 'freshness_constraint';
        eligibility =
          request.deliveryMode === 'CAMPUS_POOL'
            ? 'POOLING_NOT_COMPATIBLE'
            : 'FRESHNESS_CONSTRAINT';
        title = SCHEDULING_SCENARIOS[scenarioId].title;
        message = SCHEDULING_SCENARIOS[scenarioId].message;
      } else if (
        request.deliveryMode === 'CAMPUS_POOL' &&
        !request.restaurant.branch.supportsCampusPool
      ) {
        scenarioId = 'scheduled_pool_incompatible';
        eligibility = 'POOLING_NOT_COMPATIBLE';
        title = SCHEDULING_SCENARIOS.scheduled_pool_incompatible.title;
        message = SCHEDULING_SCENARIOS.scheduled_pool_incompatible.message;
      }
    }

    return {
      quoteId: `SCHED-DEMO-${nowMs.toString(36).toUpperCase()}`,
      restaurantId: request.restaurant.id,
      campusLocationId: request.deliveryLocation.id,
      cartFingerprint: fingerprint,
      deliveryMode: request.deliveryMode,
      deliveryTiming: 'SCHEDULED',
      requestedDeliveryIso: request.requestedDeliveryIso,
      dateKey: reqParts.dateKey,
      slotId,
      arrivalWindow: {
        startIso: windowStartIso,
        endIso: windowEndIso,
        label: `${formatISTTimeLabel(Date.parse(windowStartIso))} – ${formatISTTimeLabel(Date.parse(windowEndIso))}`,
      },
      timeline,
      createdAtIso: epochMsToISTIso(nowMs),
      expiresAtIso: epochMsToISTIso(nowMs + SCHEDULING_QUOTE_TTL_MS),
      eligibility,
      eligibilityTitle: title,
      eligibilityMessage: message,
      schedulingFeePaise: scenarioDef?.schedulingFeePaise ?? 0,
      earliestFeasibleIso,
      scenarioId,
      isDemoData: true,
    };
  }

  isQuoteExpired(
    quote: SchedulingQuote,
    clock: SchedulingClock = systemSchedulingClock,
  ): boolean {
    if (quote.eligibility === 'QUOTE_EXPIRED') return true;
    const expiresMs = Date.parse(quote.expiresAtIso);
    if (Number.isNaN(expiresMs)) return true;
    return clock.nowMs() >= expiresMs;
  }

  generateDeliverySlots(params: {
    restaurant: Restaurant;
    items: SchedulingQuoteRequest['items'];
    deliveryLocation: SchedulingQuoteRequest['deliveryLocation'];
    deliveryMode: SchedulingQuoteRequest['deliveryMode'];
    dateKey: string;
    clock?: SchedulingClock;
    bookedCountsBySlotId?: Record<string, number>;
    intervalMinutes?: number;
  }): DeliverySlot[] {
    const parsed = parseDateKey(params.dateKey);
    if (!parsed) return [];
    const clock = params.clock ?? systemSchedulingClock;
    const interval = params.intervalMinutes ?? DEFAULT_SLOT_INTERVAL_MINUTES;
    const slots: DeliverySlot[] = [];

    // Generate 15-minute slots from 09:00 to 22:45 IST
    for (let hour = 9; hour <= 22; hour += 1) {
      for (let minute = 0; minute < 60; minute += interval) {
        const slotMs = istDateTimeToEpochMs(
          parsed.year,
          parsed.month,
          parsed.day,
          hour,
          minute,
        );
        const slotId = `SLOT-${params.dateKey}-${String(hour).padStart(2, '0')}${String(minute).padStart(2, '0')}`;
        const requestedIso = epochMsToISTIso(slotMs);
        const booked = params.bookedCountsBySlotId?.[slotId] ?? 0;

        const quote = this.generateQuote(
          {
            restaurant: params.restaurant,
            items: params.items,
            deliveryLocation: params.deliveryLocation,
            deliveryMode: params.deliveryMode,
            requestedDeliveryIso: requestedIso,
            slotId,
          },
          clock,
          booked,
        );

        slots.push({
          slotId,
          dateKey: params.dateKey,
          requestedArrivalIso: requestedIso,
          displayLabel: formatISTTimeLabel(slotMs),
          arrivalWindow: quote.arrivalWindow,
          available: quote.eligibility === 'ELIGIBLE',
          eligibility: quote.eligibility,
          eligibilityReason: quote.eligibilityMessage,
          remainingCapacity: Math.max(0, DEFAULT_MAX_SLOT_CAPACITY - booked),
          maxCapacity: DEFAULT_MAX_SLOT_CAPACITY,
        });
      }
    }

    return slots;
  }
}

export const demoSchedulingService = new DemoSchedulingQuoteProvider();
