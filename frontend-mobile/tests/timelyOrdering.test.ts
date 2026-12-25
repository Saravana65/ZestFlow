import {
  getCustomizationProfileForFoodItem,
  SCHEDULING_SCENARIO_LIST,
} from '@/data';
import {
  buildCartFingerprint,
  buildPreparationTimeline,
  calculateCartBill,
  DEMO_PAYMENT_METHODS,
  demoPoolingService,
  demoRepository,
  demoSchedulingService,
  isTimestampWithinOperatingHours,
  placeSimulatedOrder,
  SCHEDULING_QUOTE_TTL_MS,
  validateCheckout,
} from '@/services';
import {
  migratePersistedOrderState,
  useCartStore,
  useCheckoutStore,
  useLocationStore,
  useOrderStore,
} from '@/stores';
import {
  createFixedClock,
  epochMsToISTIso,
  formatISTDateLabel,
  formatISTTimeLabel,
  getISTCalendarDates,
  istDateTimeToEpochMs,
} from '@/utils';

const demoCampusLocations = demoRepository.getCampusLocations();

function seedOpenRestaurantCart() {
  useCartStore.getState().clearCart();
  const restaurants = demoRepository.getRestaurants();
  const restaurant =
    restaurants.find(
      (r) =>
        r.isAvailable !== false &&
        r.branch.isOpen &&
        r.branch.supportsCampusPool &&
        demoRepository
          .getFoodItems(r.id)
          .some((i) => i.isAvailable && !getCustomizationProfileForFoodItem(i)),
    ) ?? restaurants[0];
  const foodItem =
    demoRepository
      .getFoodItems(restaurant.id)
      .find((i) => i.isAvailable && !getCustomizationProfileForFoodItem(i)) ??
    demoRepository.getFoodItems(restaurant.id)[0];

  useCartStore.getState().tryAddItem(foodItem, [], 1);
  return { restaurant, foodItem };
}

describe('Phase 11: Timely Ordering Clock, Reverse KOT, Freshness & Scheduling', () => {
  beforeEach(() => {
    useCartStore.getState().clearCart();
    useOrderStore.getState().resetOrders();
    useCheckoutStore.getState().resetAttempt();
    useCheckoutStore.getState().setDeliveryMode('standard');
    useCheckoutStore.getState().setDeliveryTiming('IMMEDIATE');
    useCheckoutStore.getState().clearSchedulingQuote();
    useCheckoutStore.getState().clearPoolingQuote();
    useCheckoutStore.getState().setPaymentMethod(DEMO_PAYMENT_METHODS[0]);
    useLocationStore.getState().confirmLocation(demoCampusLocations[0]);
  });

  it('defines at least 12 deterministic scheduling scenarios', () => {
    expect(SCHEDULING_SCENARIO_LIST.length).toBeGreaterThanOrEqual(12);
  });

  it('handles Asia/Kolkata 7-day calendar horizon and midnight rollover cleanly', () => {
    // 2026-12-16 23:50 IST
    const lateNightMs = istDateTimeToEpochMs(2026, 12, 16, 23, 50);
    const dates = getISTCalendarDates(lateNightMs, 7);
    expect(dates).toHaveLength(7);
    expect(dates[0].dateKey).toBe('2026-12-16');
    expect(dates[0].label).toBe('Today');
    expect(dates[1].dateKey).toBe('2026-12-17');
    expect(dates[1].label).toBe('Tomorrow');
    expect(formatISTDateLabel('2026-12-17', lateNightMs)).toBe('Tomorrow');

    // 15 minutes later crosses midnight to 2026-12-17 00:05 IST
    const afterMidnightMs = lateNightMs + 15 * 60 * 1000;
    const afterDates = getISTCalendarDates(afterMidnightMs, 7);
    expect(afterDates[0].dateKey).toBe('2026-12-17');
    expect(formatISTTimeLabel(afterMidnightMs)).toBe('12:05 AM');
  });

  it('calculates Reverse KOT lead time accounting for prep/rider overlap and post-prep freshness', () => {
    const { restaurant, foodItem } = seedOpenRestaurantCart();
    const requestedMs = istDateTimeToEpochMs(2026, 12, 16, 13, 0);

    // Long preparation (40 mins) should NOT inflate post-prep freshness exposure
    const longPrepItem = {
      ...foodItem,
      preparationMinutes: 40,
      freshnessProfile: { optimalWindowMinutes: 25, packagingStyle: 'Insulated' },
    };
    const timeline = buildPreparationTimeline({
      restaurant,
      items: [
        {
          ...useCartStore.getState().items[0],
          foodItem: longPrepItem,
        },
      ],
      requestedDeliveryMs: requestedMs,
      deliveryMode: 'STANDARD',
    });

    // Lead time = max(40, 8) + transit + handover(3) + buffer(4)
    expect(timeline.totalLeadTimeMinutes).toBe(
      40 + timeline.transitMinutes + timeline.handoverMinutes + timeline.bufferMinutes,
    );
    // Freshness exposure = handover - foodReady = transit + handover + buffer (NOT 40 + transit...)
    expect(timeline.freshnessExposureMinutes).toBeLessThan(28);
  });

  it('rejects past timestamps, insufficient lead time, and outside 7-day horizon', () => {
    const { restaurant } = seedOpenRestaurantCart();
    const clock = createFixedClock(istDateTimeToEpochMs(2026, 12, 16, 12, 40));

    const pastQuote = demoSchedulingService.generateQuote(
      {
        restaurant,
        items: useCartStore.getState().items,
        deliveryLocation: demoCampusLocations[0],
        deliveryMode: 'STANDARD',
        requestedDeliveryIso: epochMsToISTIso(
          istDateTimeToEpochMs(2026, 12, 16, 12, 15),
        ),
      },
      clock,
    );
    expect(pastQuote.eligibility).toBe('TIME_IN_PAST');

    const tooSoonQuote = demoSchedulingService.generateQuote(
      {
        restaurant,
        items: useCartStore.getState().items,
        deliveryLocation: demoCampusLocations[0],
        deliveryMode: 'STANDARD',
        requestedDeliveryIso: epochMsToISTIso(
          istDateTimeToEpochMs(2026, 12, 16, 12, 45),
        ),
      },
      clock,
    );
    expect(tooSoonQuote.eligibility).toBe('INSUFFICIENT_LEAD_TIME');
    expect(tooSoonQuote.earliestFeasibleIso).toBeDefined();

    const farFutureQuote = demoSchedulingService.generateQuote(
      {
        restaurant,
        items: useCartStore.getState().items,
        deliveryLocation: demoCampusLocations[0],
        deliveryMode: 'STANDARD',
        requestedDeliveryIso: epochMsToISTIso(
          istDateTimeToEpochMs(2026, 12, 26, 13, 0),
        ),
      },
      clock,
    );
    expect(farFutureQuote.eligibility).toBe('OUTSIDE_SCHEDULING_HORIZON');
  });

  it('validates operating hours including overnight schedules and future windows for closed restaurants', () => {
    const { restaurant } = seedOpenRestaurantCart();
    const overnightRest = {
      ...restaurant,
      operatingHours: { opensAt: '18:00', closesAt: '02:00', slots: [] },
    };

    expect(
      isTimestampWithinOperatingHours(
        overnightRest,
        istDateTimeToEpochMs(2026, 12, 16, 23, 30),
      ),
    ).toBe(true);
    expect(
      isTimestampWithinOperatingHours(
        overnightRest,
        istDateTimeToEpochMs(2026, 12, 17, 1, 15),
      ),
    ).toBe(true);
    expect(
      isTimestampWithinOperatingHours(
        overnightRest,
        istDateTimeToEpochMs(2026, 12, 16, 13, 0),
      ),
    ).toBe(false);

    // Currently closed at 10:00 AM, but future 7:30 PM slot is inside 18:00-02:00 operating hours
    const morningClock = createFixedClock(istDateTimeToEpochMs(2026, 12, 16, 10, 0));
    const eveningQuote = demoSchedulingService.generateQuote(
      {
        restaurant: overnightRest,
        items: useCartStore.getState().items,
        deliveryLocation: demoCampusLocations[0],
        deliveryMode: 'STANDARD',
        requestedDeliveryIso: epochMsToISTIso(
          istDateTimeToEpochMs(2026, 12, 16, 19, 30),
        ),
      },
      morningClock,
    );
    expect(eveningQuote.eligibility).toBe('ELIGIBLE');
  });

  it('enforces demonstration kitchen capacity, quote expiration, and fingerprint consistency', () => {
    const { restaurant } = seedOpenRestaurantCart();
    const clock = createFixedClock(istDateTimeToEpochMs(2026, 12, 16, 10, 0));
    const reqIso = epochMsToISTIso(istDateTimeToEpochMs(2026, 12, 16, 13, 0));

    const fullSlotQuote = demoSchedulingService.generateQuote(
      {
        restaurant,
        items: useCartStore.getState().items,
        deliveryLocation: demoCampusLocations[0],
        deliveryMode: 'STANDARD',
        requestedDeliveryIso: reqIso,
      },
      clock,
      6, // max capacity reached
    );
    expect(fullSlotQuote.eligibility).toBe('CAPACITY_REACHED');

    const validQuote = demoSchedulingService.generateQuote(
      {
        restaurant,
        items: useCartStore.getState().items,
        deliveryLocation: demoCampusLocations[0],
        deliveryMode: 'STANDARD',
        requestedDeliveryIso: reqIso,
      },
      clock,
      1,
    );
    expect(validQuote.eligibility).toBe('ELIGIBLE');

    const expiredClock = createFixedClock(clock.nowMs() + SCHEDULING_QUOTE_TTL_MS + 1000);
    expect(demoSchedulingService.isQuoteExpired(validQuote, expiredClock)).toBe(true);

    const expiredValidation = validateCheckout({
      items: useCartStore.getState().items,
      activeRestaurantId: restaurant.id,
      appliedCoupon: null,
      deliveryLocation: demoCampusLocations[0],
      paymentMethod: DEMO_PAYMENT_METHODS[0],
      deliveryMode: 'standard',
      deliveryTiming: 'SCHEDULED',
      schedulingQuote: validQuote,
      schedulingClock: expiredClock,
    });
    expect(expiredValidation.valid).toBe(false);
  });

  it('places a Scheduled Campus Pool order with SCHEDULED_HOLD status, pooled savings, and zero double-counting', async () => {
    const { restaurant } = seedOpenRestaurantCart();
    const clock = createFixedClock(istDateTimeToEpochMs(2026, 12, 16, 10, 0));
    const reqIso = epochMsToISTIso(istDateTimeToEpochMs(2026, 12, 16, 13, 0));
    const items = useCartStore.getState().items;

    const schedQuote = demoSchedulingService.generateQuote(
      {
        restaurant,
        items,
        deliveryLocation: demoCampusLocations[0],
        deliveryMode: 'CAMPUS_POOL',
        requestedDeliveryIso: reqIso,
        slotId: 'SLOT-2026-12-16-1300',
      },
      clock,
    );
    expect(schedQuote.eligibility).toBe('ELIGIBLE');

    const poolQuote = demoPoolingService.generateQuote(
      {
        restaurant,
        items,
        deliveryLocation: demoCampusLocations[0],
        deliveryTiming: 'SCHEDULED',
        requestedDeliveryIso: reqIso,
        scenarioOverride: 'eligible_pool',
      },
      () => clock.nowMs(),
    );
    expect(poolQuote.cartFingerprint).toBe(
      buildCartFingerprint(
        restaurant.id,
        items,
        demoCampusLocations[0].id,
        'SCHEDULED',
        reqIso,
      ),
    );

    const expectedBill = calculateCartBill(items, null, restaurant.id, {
      deliveryChargePaiseOverride: poolQuote.pooledDeliveryFeePaise,
    });

    const outcome = await placeSimulatedOrder({
      submissionAttemptId: 'ATT-SCHED-POOL-1',
      items,
      activeRestaurantId: restaurant.id,
      appliedCoupon: null,
      deliveryLocation: demoCampusLocations[0],
      deliveryPreference: useLocationStore.getState().deliveryPreference,
      paymentMethod: DEMO_PAYMENT_METHODS[0],
      scenario: 'success',
      deliveryMode: 'campus_pool',
      deliveryTiming: 'SCHEDULED',
      poolingQuote: poolQuote,
      schedulingQuote: schedQuote,
      clock: () => clock.nowMs(),
      schedulingClock: clock,
      persistOrder: useOrderStore.getState().addOrder,
      clearCartAfterOrder: useCartStore.getState().clearCart,
    });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    expect(outcome.order.status).toBe('SCHEDULED_HOLD');
    expect(outcome.order.deliveryTiming).toBe('SCHEDULED');
    expect(outcome.order.deliveryMode).toBe('CAMPUS_POOL');
    expect(outcome.order.poolingSavingsPaise).toBe(2000);
    expect(outcome.order.bill.totalPayablePaise).toBe(expectedBill.totalPayablePaise);
    expect(outcome.order.requestedDeliveryIso).toBe(reqIso);
    expect(useOrderStore.getState().getBookedSlotCount(restaurant.id, 'SLOT-2026-12-16-1300')).toBe(1);

    // Historical migration preserves legacy orders
    const legacy = useOrderStore.getState().orders[1];
    const migrated = migratePersistedOrderState({ orders: [legacy] });
    expect(migrated.orders[0].id).toBe(legacy.id);
  });
});
