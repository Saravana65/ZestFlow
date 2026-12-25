import { getCustomizationProfileForFoodItem, POOLING_SCENARIO_LIST } from '@/data';
import {
  buildCartFingerprint,
  calculateCartBill,
  calculatePoolingFeeBreakdown,
  DEMO_PAYMENT_METHODS,
  demoPoolingService,
  demoRepository,
  getAvailableDemoCoupons,
  placeSimulatedOrder,
  QUOTE_TTL_MS,
  STANDARD_DELIVERY_FEE_PAISE,
  validateCheckout,
} from '@/services';
import {
  migratePersistedOrderState,
  useCartStore,
  useCheckoutStore,
  useLocationStore,
  useOrderStore,
} from '@/stores';

const demoCampusLocations = demoRepository.getCampusLocations();

function seedCartForPooling() {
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

  useCartStore.getState().tryAddItem(foodItem, [], 2);
  return { restaurant, foodItem };
}

describe('Phase 10: Campus Food Pooling Service, Pricing & Order Placement', () => {
  beforeEach(() => {
    useCartStore.getState().clearCart();
    useOrderStore.getState().resetOrders();
    useCheckoutStore.getState().resetAttempt();
    useCheckoutStore.getState().setDeliveryMode('standard');
    useCheckoutStore.getState().setPoolingScenarioOverride(undefined);
    useCheckoutStore.getState().clearPoolingQuote();
    useCheckoutStore.getState().setPaymentMethod(DEMO_PAYMENT_METHODS[0]);
    useLocationStore.getState().confirmLocation(demoCampusLocations[0]);
  });

  it('defines at least 8 deterministic demonstration pooling scenarios', () => {
    expect(POOLING_SCENARIO_LIST.length).toBeGreaterThanOrEqual(8);
  });

  it('generates eligible Campus Pool quote and calculates integer-paise savings accurately', () => {
    const { restaurant } = seedCartForPooling();
    const fixedNow = 1_700_000_000_000;
    const quote = demoPoolingService.generateQuote(
      {
        restaurant,
        items: useCartStore.getState().items,
        deliveryLocation: demoCampusLocations[0],
        scenarioOverride: 'eligible_pool',
      },
      () => fixedNow,
    );

    expect(quote.eligibility).toBe('ELIGIBLE');
    expect(quote.standardDeliveryFeePaise).toBe(STANDARD_DELIVERY_FEE_PAISE);
    expect(quote.pooledDeliveryFeePaise).toBe(1500);
    expect(quote.estimatedSavingsPaise).toBe(2000);
    expect(quote.pooledEtaMax).toBeGreaterThan(quote.standardEtaMax);
    expect(quote.isDemoData).toBe(true);
  });

  it('handles no_compatible_orders, freshness_constraint, rider_capacity_reached, and unsupported_location scenarios', () => {
    const { restaurant } = seedCartForPooling();
    const items = useCartStore.getState().items;

    const noOrders = demoPoolingService.generateQuote({
      restaurant,
      items,
      deliveryLocation: demoCampusLocations[0],
      scenarioOverride: 'no_compatible_orders',
    });
    expect(noOrders.eligibility).toBe('NO_COMPATIBLE_ORDERS');
    expect(noOrders.estimatedSavingsPaise).toBe(0);

    const freshness = demoPoolingService.generateQuote({
      restaurant,
      items,
      deliveryLocation: demoCampusLocations[0],
      scenarioOverride: 'freshness_constraint',
    });
    expect(freshness.eligibility).toBe('FRESHNESS_CONSTRAINT');
    expect(freshness.estimatedSavingsPaise).toBe(0);

    const capacity = demoPoolingService.generateQuote({
      restaurant,
      items,
      deliveryLocation: demoCampusLocations[0],
      scenarioOverride: 'rider_capacity_reached',
    });
    expect(capacity.eligibility).toBe('RIDER_CAPACITY_REACHED');
    expect(capacity.simulatedCandidateOrderCount).toBe(3);

    const unsupported = demoPoolingService.generateQuote({
      restaurant,
      items,
      deliveryLocation: demoCampusLocations[0],
      scenarioOverride: 'unsupported_location',
    });
    expect(unsupported.eligibility).toBe('LOCATION_NOT_SUPPORTED');
  });

  it('prevents negative fees/savings and keeps coupon discounts separate from pooled delivery savings', () => {
    const ineligible = calculatePoolingFeeBreakdown({
      standardDeliveryFeePaise: 3500,
      pooledDeliveryFeePaise: -500,
      isEligible: false,
    });
    expect(ineligible.savingsPaise).toBe(0);
    expect(ineligible.pooledDeliveryFeePaise).toBe(3500);

    const { restaurant } = seedCartForPooling();
    const items = useCartStore.getState().items;
    const coupon = getAvailableDemoCoupons()[0];

    const standardBill = calculateCartBill(items, coupon, restaurant.id);
    const pooledBill = calculateCartBill(items, coupon, restaurant.id, {
      deliveryChargePaiseOverride: 1500,
    });

    expect(pooledBill.couponDiscountPaise).toBe(standardBill.couponDiscountPaise);
    expect(standardBill.totalPayablePaise - pooledBill.totalPayablePaise).toBe(2000);
  });

  it('detects quote expiration and fingerprint mismatch without silently switching delivery mode', async () => {
    const { restaurant } = seedCartForPooling();
    const fixedNow = 1_700_000_000_000;
    const quote = demoPoolingService.generateQuote(
      {
        restaurant,
        items: useCartStore.getState().items,
        deliveryLocation: demoCampusLocations[0],
        scenarioOverride: 'eligible_pool',
      },
      () => fixedNow,
    );

    expect(demoPoolingService.isQuoteExpired(quote, () => fixedNow + 1000)).toBe(false);
    expect(demoPoolingService.isQuoteExpired(quote, () => fixedNow + QUOTE_TTL_MS + 1)).toBe(true);

    // Expired quote fails checkout validation and does not silently place a standard order
    const expiredCheck = validateCheckout({
      items: useCartStore.getState().items,
      activeRestaurantId: restaurant.id,
      appliedCoupon: null,
      deliveryLocation: demoCampusLocations[0],
      paymentMethod: DEMO_PAYMENT_METHODS[0],
      deliveryMode: 'campus_pool',
      poolingQuote: quote,
      clock: () => fixedNow + QUOTE_TTL_MS + 1,
    });
    expect(expiredCheck.valid).toBe(false);

    // Location change creates fingerprint mismatch
    const changedFp = buildCartFingerprint(
      restaurant.id,
      useCartStore.getState().items,
      demoCampusLocations[1].id,
    );
    expect(changedFp).not.toBe(quote.cartFingerprint);

    const mismatchCheck = validateCheckout({
      items: useCartStore.getState().items,
      activeRestaurantId: restaurant.id,
      appliedCoupon: null,
      deliveryLocation: demoCampusLocations[1],
      paymentMethod: DEMO_PAYMENT_METHODS[0],
      deliveryMode: 'campus_pool',
      poolingQuote: quote,
      clock: () => fixedNow + 1000,
    });
    expect(mismatchCheck.valid).toBe(false);
  });

  it('places a Campus Pool simulated order, persists snapshot & savings, and preserves state on payment failure', async () => {
    const { restaurant } = seedCartForPooling();
    const fixedNow = 1_700_000_000_000;
    const quote = demoPoolingService.generateQuote(
      {
        restaurant,
        items: useCartStore.getState().items,
        deliveryLocation: demoCampusLocations[0],
        scenarioOverride: 'eligible_pool',
      },
      () => fixedNow,
    );

    // Failed payment preserves cart and mode
    const failed = await placeSimulatedOrder({
      submissionAttemptId: 'ATT-POOL-FAIL',
      items: useCartStore.getState().items,
      activeRestaurantId: restaurant.id,
      appliedCoupon: null,
      deliveryLocation: demoCampusLocations[0],
      deliveryPreference: useLocationStore.getState().deliveryPreference,
      paymentMethod: DEMO_PAYMENT_METHODS[0],
      scenario: 'failed',
      deliveryMode: 'campus_pool',
      poolingQuote: quote,
      clock: () => fixedNow + 1000,
      persistOrder: useOrderStore.getState().addOrder,
      clearCartAfterOrder: useCartStore.getState().clearCart,
    });
    expect(failed.ok).toBe(false);
    expect(useCartStore.getState().items).toHaveLength(1);

    // Successful placement
    const success = await placeSimulatedOrder({
      submissionAttemptId: 'ATT-POOL-OK',
      items: useCartStore.getState().items,
      activeRestaurantId: restaurant.id,
      appliedCoupon: null,
      deliveryLocation: demoCampusLocations[0],
      deliveryPreference: useLocationStore.getState().deliveryPreference,
      paymentMethod: DEMO_PAYMENT_METHODS[0],
      scenario: 'success',
      deliveryMode: 'campus_pool',
      poolingQuote: quote,
      clock: () => fixedNow + 1000,
      persistOrder: useOrderStore.getState().addOrder,
      clearCartAfterOrder: useCartStore.getState().clearCart,
    });

    expect(success.ok).toBe(true);
    if (!success.ok) return;

    expect(success.order.deliveryMode).toBe('CAMPUS_POOL');
    expect(success.order.poolingSavingsPaise).toBe(2000);
    expect(success.order.bill.deliveryChargePaise).toBe(1500);
    expect(success.order.poolingStatus).toBe('FINDING_COMPATIBLE_ORDERS');
    expect(useCartStore.getState().items).toHaveLength(0);
  });

  it('migrates historical Phase 9 standard orders safely in useOrderStore', () => {
    const legacy = useOrderStore.getState().orders[0];
    const { deliveryMode: _omit, ...withoutMode } = legacy;
    const migrated = migratePersistedOrderState({ orders: [withoutMode] });
    expect(migrated.orders[0].deliveryMode).toBe('STANDARD');
    expect(migrated.orders[0].poolingSavingsPaise).toBe(0);
  });
});
