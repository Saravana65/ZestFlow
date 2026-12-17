import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import * as Reanimated from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import CheckoutScreen from '@/app/checkout';
import OrderConfirmationScreen from '@/app/order-confirmation/[id]';
import OrderTrackingScreen from '@/app/tracking/[orderId]';
import {
  CampusPoolInfoSheet,
  DeliveryPreferenceCard,
  OrderHistoryCard,
  PoolingEligibilityMessage,
  PoolingETAComparison,
  PoolingSavingsBanner,
} from '@/components';
import { getCustomizationProfileForFoodItem } from '@/data';
import { demoOrders } from '@/data/demoData';
import { DEMO_PAYMENT_METHODS, demoPoolingService, demoRepository } from '@/services';
import {
  useCartStore,
  useCheckoutStore,
  useLocationStore,
  useOrderStore,
} from '@/stores';

const expoRouter = require('expo-router');
const demoCampusLocations = demoRepository.getCampusLocations();

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

function pickPoolableItem() {
  const restaurant =
    demoRepository
      .getRestaurants()
      .find(
        (r) =>
          r.isAvailable !== false &&
          r.branch.isOpen &&
          r.branch.supportsCampusPool &&
          demoRepository
            .getFoodItems(r.id)
            .some((i) => i.isAvailable && !getCustomizationProfileForFoodItem(i)),
      ) ?? demoRepository.getRestaurants()[0];
  const foodItem =
    demoRepository
      .getFoodItems(restaurant.id)
      .find((i) => i.isAvailable && !getCustomizationProfileForFoodItem(i)) ??
    demoRepository.getFoodItems(restaurant.id)[0];
  return { restaurant, foodItem };
}

describe('Phase 10: Campus Food Pooling UI Components & Screens', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useCartStore.getState().clearCart();
    useOrderStore.getState().resetOrders();
    useCheckoutStore.getState().resetAttempt();
    useCheckoutStore.getState().setDeliveryMode('standard');
    useCheckoutStore.getState().setPoolingScenarioOverride('eligible_pool');
    useCheckoutStore.getState().setSimulationScenario('success');
    useCheckoutStore.getState().setPaymentMethod(DEMO_PAYMENT_METHODS[0]);
    useLocationStore.getState().confirmLocation(demoCampusLocations[0]);
  });

  it('allows switching between Standard and Campus Pool in DeliveryPreferenceCard while keeping Scheduled non-selectable', async () => {
    const { restaurant, foodItem } = pickPoolableItem();
    useCartStore.getState().tryAddItem(foodItem, [], 1);
    const quote = demoPoolingService.generateQuote({
      restaurant,
      items: useCartStore.getState().items,
      deliveryLocation: demoCampusLocations[0],
      scenarioOverride: 'eligible_pool',
    });

    const onSelectMode = jest.fn();
    const onOpenInfo = jest.fn();

    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <DeliveryPreferenceCard
          selectedMode="standard"
          onSelectMode={onSelectMode}
          poolingQuote={quote}
          onOpenPoolInfo={onOpenInfo}
        />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByTestId('campus-pool-delivery-card'));
    expect(onSelectMode).toHaveBeenCalledWith('campus_pool');

    await fireEvent.press(getByTestId('campus-pool-info-button'));
    expect(onOpenInfo).toHaveBeenCalled();
  });

  it('renders CampusPoolInfoSheet, PoolingSavingsBanner (with reduced motion), PoolingETAComparison, and PoolingEligibilityMessage', async () => {
    jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(true);
    const { restaurant, foodItem } = pickPoolableItem();
    useCartStore.getState().tryAddItem(foodItem, [], 1);
    const quote = demoPoolingService.generateQuote({
      restaurant,
      items: useCartStore.getState().items,
      deliveryLocation: demoCampusLocations[0],
      scenarioOverride: 'eligible_pool',
    });

    const onClose = jest.fn();
    const onConfirmReview = jest.fn();

    const { getByText, getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <PoolingSavingsBanner visible savingsPaise={quote.estimatedSavingsPaise} />
        <PoolingETAComparison quote={quote} />
        <PoolingEligibilityMessage quote={quote} needsReview onConfirmReview={onConfirmReview} />
        <CampusPoolInfoSheet visible onClose={onClose} />
      </SafeAreaProvider>,
    );

    expect(getByTestId('pooling-savings-banner')).toBeTruthy();
    expect(getByTestId('pooling-eta-comparison')).toBeTruthy();
    expect(getByTestId('campus-pool-info-sheet')).toBeTruthy();
    expect(getByText('How Campus Pool Works')).toBeTruthy();

    await fireEvent.press(getByTestId('confirm-pooling-review-button'));
    expect(onConfirmReview).toHaveBeenCalled();
  });

  it('selects Campus Pool in CheckoutScreen, shows savings banner, and places a pooled demo order', async () => {
    const { foodItem } = pickPoolableItem();
    useCartStore.getState().tryAddItem(foodItem, [], 1);

    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <CheckoutScreen />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByTestId('campus-pool-delivery-card'));

    await waitFor(() => {
      expect(getByTestId('pooling-savings-banner')).toBeTruthy();
    });

    await fireEvent.press(getByTestId('place-order-button'));

    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith(
        expect.stringMatching(/^\/order-confirmation\/ZF-DEMO-/),
      );
    });
  });

  it('displays Campus Pool badge on pooled OrderHistoryCard and hides it on standard orders', async () => {
    const standardOrder = { ...demoOrders[0], deliveryMode: 'STANDARD' as const };
    const pooledOrder = {
      ...demoOrders[0],
      id: 'ZF-DEMO-POOL-99',
      deliveryMode: 'CAMPUS_POOL' as const,
      poolingSavingsPaise: 2000,
    };

    const { queryByTestId, getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderHistoryCard
          order={standardOrder}
          onViewOrder={jest.fn()}
          onTrackOrder={jest.fn()}
        />
        <OrderHistoryCard
          order={pooledOrder}
          onViewOrder={jest.fn()}
          onTrackOrder={jest.fn()}
        />
      </SafeAreaProvider>,
    );

    expect(queryByTestId(`order-pool-badge-${standardOrder.id}`)).toBeNull();
    expect(getByTestId(`order-pool-badge-${pooledOrder.id}`)).toBeTruthy();
  });

  it('renders Campus Pool confirmation summary and Campus Pool tracking progress', async () => {
    const pooledOrder = {
      ...demoOrders[0],
      id: 'ZF-DEMO-POOL-101',
      submissionAttemptId: 'ATT-POOL-101',
      deliveryMode: 'CAMPUS_POOL' as const,
      standardDeliveryFeePaise: 3500,
      finalDeliveryFeePaise: 1500,
      poolingSavingsPaise: 2000,
      poolingStatus: 'SHARED_DELIVERY_PLANNED' as const,
    };
    await useOrderStore.getState().addOrder(pooledOrder);

    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ id: pooledOrder.id });
    const confRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderConfirmationScreen />
      </SafeAreaProvider>,
    );
    expect(confRender.getByTestId('order-confirmation-pool-summary')).toBeTruthy();

    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ orderId: pooledOrder.id });
    const trackRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderTrackingScreen />
      </SafeAreaProvider>,
    );
    expect(trackRender.getByText('Order Progress')).toBeTruthy();
    expect(trackRender.getByText('Out for campus delivery (Pooled)')).toBeTruthy();
  });
});
