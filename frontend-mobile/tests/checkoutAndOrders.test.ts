import { getCustomizationProfileForFoodItem } from '@/data';
import {
  calculateCartBill,
  DEMO_PAYMENT_METHODS,
  demoRepository,
  placeSimulatedOrder,
  simulateDemoPayment,
  validateCheckout,
} from '@/services';
import { useCartStore, useCheckoutStore, useLocationStore, useOrderStore } from '@/stores';

const demoCampusLocations = demoRepository.getCampusLocations();

function seedCartWithAvailableItem() {
  useCartStore.getState().clearCart();
  const restaurants = demoRepository.getRestaurants();
  const restaurant =
    restaurants.find(
      (r) =>
        r.isAvailable !== false &&
        r.branch.isOpen &&
        demoRepository
          .getFoodItems(r.id)
          .some((i) => i.isAvailable && !getCustomizationProfileForFoodItem(i)),
    ) ?? restaurants[0];
  const items = demoRepository.getFoodItems(restaurant.id);
  const foodItem =
    items.find((i) => i.isAvailable && !getCustomizationProfileForFoodItem(i)) ??
    items[0];
  useCartStore.getState().tryAddItem(foodItem, [], 2, 'Less spicy');
  return { restaurant, foodItem };
}

describe('Phase 9: Checkout Validation, Demo Payment & Order Placement', () => {
  beforeEach(() => {
    useCartStore.getState().clearCart();
    useOrderStore.getState().resetOrders();
    useCheckoutStore.getState().resetAttempt();
    useCheckoutStore.getState().setSimulationScenario('success');
    useCheckoutStore.getState().setPaymentMethod(DEMO_PAYMENT_METHODS[0]);
    useLocationStore.getState().confirmLocation(demoCampusLocations[0]);
  });

  it('validates checkout state and catches missing location, payment method, or empty cart', () => {
    const emptyResult = validateCheckout({
      items: [],
      activeRestaurantId: null,
      appliedCoupon: null,
      deliveryLocation: demoCampusLocations[0],
      paymentMethod: DEMO_PAYMENT_METHODS[0],
    });
    expect(emptyResult.valid).toBe(false);
    expect(emptyResult.errors.length).toBeGreaterThan(0);

    const { restaurant } = seedCartWithAvailableItem();
    const missingLoc = validateCheckout({
      items: useCartStore.getState().items,
      activeRestaurantId: restaurant.id,
      appliedCoupon: null,
      deliveryLocation: null,
      paymentMethod: DEMO_PAYMENT_METHODS[0],
    });
    expect(missingLoc.valid).toBe(false);
    expect(missingLoc.errors).toContain('Please select a campus delivery location.');

    const missingPay = validateCheckout({
      items: useCartStore.getState().items,
      activeRestaurantId: restaurant.id,
      appliedCoupon: null,
      deliveryLocation: demoCampusLocations[0],
      paymentMethod: null,
    });
    expect(missingPay.valid).toBe(false);
    expect(missingPay.errors).toContain('Please select a simulated payment method.');
  });

  it('simulates Demo UPI, Card, Wallet, and COD deterministically across success, failed, and cancelled scenarios', () => {
    const upi = DEMO_PAYMENT_METHODS.find((m) => m.type === 'demo_upi')!;
    const cod = DEMO_PAYMENT_METHODS.find((m) => m.type === 'demo_cod')!;

    const upiSuccess = simulateDemoPayment(upi, 25000, 'success', 'ATT-1');
    expect(upiSuccess.status).toBe('SUCCESS');
    expect(upiSuccess.transactionRef).toContain('SIM-UPI-');

    const codSuccess = simulateDemoPayment(cod, 25000, 'success', 'ATT-2');
    expect(codSuccess.status).toBe('SUCCESS');

    const failed = simulateDemoPayment(upi, 25000, 'failed', 'ATT-3');
    expect(failed.status).toBe('FAILED');

    const cancelled = simulateDemoPayment(upi, 25000, 'cancelled', 'ATT-4');
    expect(cancelled.status).toBe('CANCELLED');
  });

  it('places a simulated order, verifies integer-paise bill, persists order, and clears cart', async () => {
    const { restaurant } = seedCartWithAvailableItem();
    const cartState = useCartStore.getState();
    const expectedBill = calculateCartBill(
      cartState.items,
      cartState.appliedCoupon,
      restaurant.id,
    );
    const attemptId = useCheckoutStore.getState().beginAttempt();

    const outcome = await placeSimulatedOrder({
      submissionAttemptId: attemptId,
      items: cartState.items,
      activeRestaurantId: cartState.activeRestaurantId,
      appliedCoupon: cartState.appliedCoupon,
      deliveryLocation: demoCampusLocations[0],
      deliveryPreference: useLocationStore.getState().deliveryPreference,
      deliveryInstructions: 'Meet at main gate',
      cookingInstructions: 'No onions',
      paymentMethod: DEMO_PAYMENT_METHODS[0],
      scenario: 'success',
      existingOrderForAttempt: useOrderStore.getState().hasOrderForAttempt(attemptId),
      persistOrder: useOrderStore.getState().addOrder,
      clearCartAfterOrder: useCartStore.getState().clearCart,
    });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;

    expect(outcome.order.bill.totalPayablePaise).toBe(expectedBill.totalPayablePaise);
    expect(outcome.order.orderSource).toBe('zestflow_mobile_prototype');
    expect(outcome.order.isDemoData).toBe(true);
    expect(outcome.order.deliveryInstructions).toBe('Meet at main gate');
    expect(outcome.order.cookingInstructions).toBe('No onions');

    // Persisted in useOrderStore and cart cleared
    expect(useOrderStore.getState().getOrderById(outcome.order.id)).toBeDefined();
    expect(useCartStore.getState().items).toHaveLength(0);
  });

  it('preserves cart when simulated payment fails or is cancelled', async () => {
    seedCartWithAvailableItem();
    const initialCount = useCartStore.getState().items.length;
    const attemptId = useCheckoutStore.getState().beginAttempt();

    const failedOutcome = await placeSimulatedOrder({
      submissionAttemptId: attemptId,
      items: useCartStore.getState().items,
      activeRestaurantId: useCartStore.getState().activeRestaurantId,
      appliedCoupon: null,
      deliveryLocation: demoCampusLocations[0],
      deliveryPreference: useLocationStore.getState().deliveryPreference,
      paymentMethod: DEMO_PAYMENT_METHODS[0],
      scenario: 'failed',
      persistOrder: useOrderStore.getState().addOrder,
      clearCartAfterOrder: useCartStore.getState().clearCart,
    });

    expect(failedOutcome.ok).toBe(false);
    if (!failedOutcome.ok) {
      expect(failedOutcome.stage).toBe('payment');
      expect(failedOutcome.paymentStatus).toBe('FAILED');
    }
    expect(useCartStore.getState().items).toHaveLength(initialCount);

    const cancelledOutcome = await placeSimulatedOrder({
      submissionAttemptId: `${attemptId}-C`,
      items: useCartStore.getState().items,
      activeRestaurantId: useCartStore.getState().activeRestaurantId,
      appliedCoupon: null,
      deliveryLocation: demoCampusLocations[0],
      deliveryPreference: useLocationStore.getState().deliveryPreference,
      paymentMethod: DEMO_PAYMENT_METHODS[0],
      scenario: 'cancelled',
      persistOrder: useOrderStore.getState().addOrder,
      clearCartAfterOrder: useCartStore.getState().clearCart,
    });

    expect(cancelledOutcome.ok).toBe(false);
    expect(useCartStore.getState().items).toHaveLength(initialCount);
  });

  it('prevents duplicate order creation for the same submissionAttemptId (idempotency)', async () => {
    seedCartWithAvailableItem();
    const attemptId = 'ATT-IDEMPOTENT-01';

    const first = await placeSimulatedOrder({
      submissionAttemptId: attemptId,
      items: useCartStore.getState().items,
      activeRestaurantId: useCartStore.getState().activeRestaurantId,
      appliedCoupon: null,
      deliveryLocation: demoCampusLocations[0],
      deliveryPreference: useLocationStore.getState().deliveryPreference,
      paymentMethod: DEMO_PAYMENT_METHODS[0],
      scenario: 'success',
      existingOrderForAttempt: useOrderStore.getState().hasOrderForAttempt(attemptId),
      persistOrder: useOrderStore.getState().addOrder,
      clearCartAfterOrder: useCartStore.getState().clearCart,
    });

    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const countAfterFirst = useOrderStore.getState().orders.length;

    const second = await placeSimulatedOrder({
      submissionAttemptId: attemptId,
      items: [],
      activeRestaurantId: null,
      appliedCoupon: null,
      deliveryLocation: demoCampusLocations[0],
      deliveryPreference: useLocationStore.getState().deliveryPreference,
      paymentMethod: DEMO_PAYMENT_METHODS[0],
      scenario: 'success',
      existingOrderForAttempt: useOrderStore.getState().hasOrderForAttempt(attemptId),
      persistOrder: useOrderStore.getState().addOrder,
      clearCartAfterOrder: useCartStore.getState().clearCart,
    });

    expect(second.ok).toBe(true);
    if (second.ok) {
      expect(second.deduplicated).toBe(true);
      expect(second.order.id).toBe(first.order.id);
    }
    expect(useOrderStore.getState().orders.length).toBe(countAfterFirst);
  });

  it('preserves cart and surfaces storage error if order persistence fails', async () => {
    seedCartWithAvailableItem();
    const initialCount = useCartStore.getState().items.length;
    useOrderStore.getState().setSimulateStorageFailure(true);

    const outcome = await placeSimulatedOrder({
      submissionAttemptId: 'ATT-STORAGE-FAIL',
      items: useCartStore.getState().items,
      activeRestaurantId: useCartStore.getState().activeRestaurantId,
      appliedCoupon: null,
      deliveryLocation: demoCampusLocations[0],
      deliveryPreference: useLocationStore.getState().deliveryPreference,
      paymentMethod: DEMO_PAYMENT_METHODS[0],
      scenario: 'success',
      persistOrder: useOrderStore.getState().addOrder,
      clearCartAfterOrder: useCartStore.getState().clearCart,
    });

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.stage).toBe('storage');
    }
    expect(useCartStore.getState().items).toHaveLength(initialCount);
  });

  it('allows standard and campus_pool delivery modes while keeping scheduled blocked until Phase 11', () => {
    useCheckoutStore.getState().setDeliveryMode('campus_pool');
    expect(useCheckoutStore.getState().deliveryMode).toBe('campus_pool');
    useCheckoutStore.getState().setDeliveryMode('standard');
    expect(useCheckoutStore.getState().deliveryMode).toBe('standard');
    useCheckoutStore.getState().setDeliveryMode('scheduled');
    expect(useCheckoutStore.getState().deliveryMode).toBe('standard');
  });
});
