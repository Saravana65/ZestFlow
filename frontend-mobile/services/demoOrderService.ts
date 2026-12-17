import {
  CampusLocation,
  CheckoutDeliveryMode,
  CustomizedCartItem,
  DeliveryPreference,
  DeliveryTimingType,
  DemoCoupon,
  DemoPaymentMethod,
  Order,
  OrderItemSnapshot,
  PaymentSimulationScenario,
  PoolingQuote,
  SchedulingQuote,
} from '@/models';
import { SchedulingClock } from '@/utils';

import { calculateCartBill } from './cartPricingService';
import { validateCheckout } from './checkoutValidation';
import { simulateDemoPayment } from './demoPaymentService';
import { demoRepository } from './demoRepository';

export interface PlaceOrderInput {
  submissionAttemptId: string;
  items: CustomizedCartItem[];
  activeRestaurantId: string | null;
  appliedCoupon: DemoCoupon | null;
  deliveryLocation: CampusLocation | null;
  deliveryPreference: DeliveryPreference;
  deliveryInstructions?: string;
  cookingInstructions?: string;
  paymentMethod: DemoPaymentMethod | null;
  scenario?: PaymentSimulationScenario;
  deliveryMode?: CheckoutDeliveryMode;
  deliveryTiming?: DeliveryTimingType;
  poolingQuote?: PoolingQuote | null;
  schedulingQuote?: SchedulingQuote | null;
  clock?: () => number;
  schedulingClock?: SchedulingClock;
  existingOrderForAttempt?: Order;
  persistOrder: (order: Order) => Promise<boolean> | boolean;
  clearCartAfterOrder: () => void;
}

export type PlaceOrderOutcome =
  | { ok: true; order: Order; deduplicated?: boolean }
  | {
      ok: false;
      stage: 'validation' | 'payment' | 'storage';
      errors: string[];
      paymentStatus?: 'FAILED' | 'CANCELLED';
    };

export async function placeSimulatedOrder(
  input: PlaceOrderInput,
): Promise<PlaceOrderOutcome> {
  // 1. Idempotency / duplicate submission check
  if (input.existingOrderForAttempt) {
    return { ok: true, order: input.existingOrderForAttempt, deduplicated: true };
  }

  // 2. Full checkout validation (including Campus Pool & Scheduling quote freshness & fingerprint)
  const validation = validateCheckout({
    items: input.items,
    activeRestaurantId: input.activeRestaurantId,
    appliedCoupon: input.appliedCoupon,
    deliveryLocation: input.deliveryLocation,
    paymentMethod: input.paymentMethod,
    deliveryMode: input.deliveryMode,
    deliveryTiming: input.deliveryTiming,
    poolingQuote: input.poolingQuote,
    schedulingQuote: input.schedulingQuote,
    clock: input.clock,
    schedulingClock: input.schedulingClock,
  });

  if (!validation.valid || !input.deliveryLocation || !input.paymentMethod || !input.activeRestaurantId) {
    return {
      ok: false,
      stage: 'validation',
      errors: validation.errors.length > 0 ? validation.errors : ['Invalid checkout state.'],
    };
  }

  const restaurant = demoRepository.getRestaurantById(input.activeRestaurantId);
  if (!restaurant) {
    return {
      ok: false,
      stage: 'validation',
      errors: ['Selected restaurant is missing from the catalogue.'],
    };
  }

  const isCampusPool =
    input.deliveryMode === 'campus_pool' &&
    input.poolingQuote?.eligibility === 'ELIGIBLE';

  // 3. Re-verify bill in integer paise
  const bill = calculateCartBill(
    input.items,
    input.appliedCoupon,
    input.activeRestaurantId,
    isCampusPool && input.poolingQuote
      ? { deliveryChargePaiseOverride: input.poolingQuote.pooledDeliveryFeePaise }
      : undefined,
  );

  // 4. Simulate payment deterministically
  const paymentResult = simulateDemoPayment(
    input.paymentMethod,
    bill.totalPayablePaise,
    input.scenario ?? 'success',
    input.submissionAttemptId,
  );

  if (paymentResult.status === 'FAILED' || paymentResult.status === 'CANCELLED') {
    return {
      ok: false,
      stage: 'payment',
      paymentStatus: paymentResult.status,
      errors: [paymentResult.message],
    };
  }

  // 5. Build immutable local Order snapshot
  const itemSnapshots: OrderItemSnapshot[] = input.items.map((line) => ({
    lineId: line.id,
    foodItemId: line.foodItem.id,
    name: line.foodItem.name,
    dietaryType: line.foodItem.dietaryType,
    quantity: line.quantity,
    baseUnitPrice: line.baseUnitPrice,
    customizationAdjustment: line.customizationAdjustment,
    unitPrice: line.unitPrice,
    lineTotal: line.lineTotal,
    selections: line.selections,
    specialInstructions: line.specialInstructions,
  }));

  const orderId = `ZF-DEMO-${Date.now().toString().slice(-6)}-${input.submissionAttemptId.slice(-4).toUpperCase()}`;

  const isScheduled =
    input.deliveryTiming === 'SCHEDULED' &&
    input.schedulingQuote?.eligibility === 'ELIGIBLE';

  const newOrder: Order = {
    id: orderId,
    submissionAttemptId: input.submissionAttemptId,
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    items: itemSnapshots,
    appliedCoupon: input.appliedCoupon,
    bill,
    deliveryLocation: input.deliveryLocation,
    deliveryPreference: input.deliveryPreference,
    deliveryInstructions: input.deliveryInstructions?.trim() || undefined,
    cookingInstructions: input.cookingInstructions?.trim() || undefined,
    paymentMethod: input.paymentMethod,
    paymentStatus: paymentResult.status,
    paymentTransactionRef: paymentResult.transactionRef,
    status: isScheduled ? 'SCHEDULED_HOLD' : 'ORDER_CONFIRMED',
    deliveryMode: isCampusPool ? 'CAMPUS_POOL' : 'STANDARD',
    deliveryTiming: isScheduled ? 'SCHEDULED' : 'IMMEDIATE',
    poolingQuoteSnapshot: isCampusPool && input.poolingQuote ? input.poolingQuote : undefined,
    standardDeliveryFeePaise: isCampusPool && input.poolingQuote
      ? input.poolingQuote.standardDeliveryFeePaise
      : bill.deliveryChargePaise,
    finalDeliveryFeePaise: bill.deliveryChargePaise,
    poolingSavingsPaise: isCampusPool && input.poolingQuote
      ? input.poolingQuote.estimatedSavingsPaise
      : 0,
    poolingStatus: isCampusPool ? 'FINDING_COMPATIBLE_ORDERS' : undefined,
    requestedDeliveryIso: isScheduled ? input.schedulingQuote?.requestedDeliveryIso : undefined,
    estimatedArrivalWindow: isScheduled ? input.schedulingQuote?.arrivalWindow : undefined,
    schedulingQuoteSnapshot: isScheduled && input.schedulingQuote ? input.schedulingQuote : undefined,
    estimatedPrepStartIso: isScheduled ? input.schedulingQuote?.timeline.kotTriggerIso : undefined,
    estimatedFoodReadyIso: isScheduled ? input.schedulingQuote?.timeline.foodReadyIso : undefined,
    estimatedRiderPickupIso: isScheduled ? input.schedulingQuote?.timeline.riderPickupIso : undefined,
    estimatedDeliveryHandoverIso: isScheduled ? input.schedulingQuote?.timeline.deliveryHandoverIso : undefined,
    schedulingScenarioId: isScheduled ? input.schedulingQuote?.scenarioId : undefined,
    placedAtIso: new Date(input.clock ? input.clock() : Date.now()).toISOString(),
    estimatedEtaMinutes:
      isCampusPool && input.poolingQuote
        ? input.poolingQuote.pooledEtaMax
        : restaurant.etaMinutesMax,
    orderSource: 'zestflow_mobile_prototype',
    isDemoData: true,
  };

  // 6. Persist order BEFORE clearing cart
  try {
    const persisted = await input.persistOrder(newOrder);
    if (!persisted) {
      return {
        ok: false,
        stage: 'storage',
        errors: ['Unable to save local demonstration order. Your cart was preserved.'],
      };
    }
  } catch {
    return {
      ok: false,
      stage: 'storage',
      errors: ['Local storage error while saving order. Your cart was preserved.'],
    };
  }

  // 7. Clear cart only after order persistence succeeds
  input.clearCartAfterOrder();

  return { ok: true, order: newOrder };
}
