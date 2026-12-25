import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import * as Reanimated from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import OrdersTabScreen from '@/app/(tabs)/orders';
import CheckoutScreen from '@/app/checkout';
import OrderConfirmationScreen from '@/app/order-confirmation/[id]';
import OrderTrackingScreen from '@/app/tracking/[orderId]';
import { DeliveryPreferenceCard, PaymentSelectionSheet } from '@/components';
import { getCustomizationProfileForFoodItem } from '@/data';
import { demoOrders } from '@/data/demoData';
import { DEMO_PAYMENT_METHODS, demoRepository } from '@/services';
import {
  useCartStore,
  useCheckoutStore,
  useLocationStore,
  useOrderStore,
} from '@/stores';

const expoRouter = require('expo-router');
const demoCampusLocations = demoRepository.getCampusLocations();

function pickOpenNonCustomItem() {
  const restaurant =
    demoRepository
      .getRestaurants()
      .find(
        (r) =>
          r.isAvailable !== false &&
          r.branch.isOpen &&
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

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 9: Checkout & Order UI Components and Screens', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useCartStore.getState().clearCart();
    useOrderStore.getState().resetOrders();
    useCheckoutStore.getState().resetAttempt();
    useCheckoutStore.getState().setSimulationScenario('success');
    useCheckoutStore.getState().setPaymentMethod(DEMO_PAYMENT_METHODS[0]);
    useLocationStore.getState().confirmLocation(demoCampusLocations[0]);
  });

  it('renders empty state on CheckoutScreen when cart is empty', async () => {
    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <CheckoutScreen />
      </SafeAreaProvider>,
    );

    expect(getByText('Your cart is empty')).toBeTruthy();
  });

  it('renders CheckoutScreen with cart item, places simulated order, and navigates to confirmation', async () => {
    const { foodItem } = pickOpenNonCustomItem();
    useCartStore.getState().tryAddItem(foodItem, [], 1);

    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <CheckoutScreen />
      </SafeAreaProvider>,
    );

    expect(getByText(demoCampusLocations[0].label)).toBeTruthy();
    expect(getByTestId('place-order-button')).toBeTruthy();

    await fireEvent.press(getByTestId('place-order-button'));

    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith(
        expect.stringMatching(/^\/order-confirmation\/ZF-DEMO-/),
      );
    });
    expect(useCartStore.getState().items).toHaveLength(0);
  });

  it('renders error banner and preserves cart when payment simulation fails', async () => {
    const { foodItem } = pickOpenNonCustomItem();
    useCartStore.getState().tryAddItem(foodItem, [], 1);
    useCheckoutStore.getState().setSimulationScenario('failed');

    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <CheckoutScreen />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByTestId('place-order-button'));

    await waitFor(() => {
      expect(getByTestId('checkout-error-banner')).toBeTruthy();
    });
    expect(useCartStore.getState().items).toHaveLength(1);
  });

  it('keeps Campus Pool (without quote) non-selectable in DeliveryPreferenceCard', async () => {
    const onSelect = jest.fn();
    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <DeliveryPreferenceCard selectedMode="standard" onSelectMode={onSelect} />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByTestId('campus-pool-delivery-card'));
    expect(onSelect).not.toHaveBeenCalled();

    await fireEvent.press(getByTestId('delivery-mode-standard'));
    expect(onSelect).toHaveBeenCalledWith('standard');
  });

  it('switches payment method in PaymentSelectionSheet', async () => {
    const onSelectMethod = jest.fn();
    const onSelectScenario = jest.fn();
    const onClose = jest.fn();

    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <PaymentSelectionSheet
          visible
          selectedMethod={DEMO_PAYMENT_METHODS[0]}
          scenario="success"
          onSelectMethod={onSelectMethod}
          onSelectScenario={onSelectScenario}
          onClose={onClose}
        />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByTestId(`payment-option-${DEMO_PAYMENT_METHODS[1].id}`));
    expect(onSelectMethod).toHaveBeenCalledWith(DEMO_PAYMENT_METHODS[1]);
    expect(onClose).toHaveBeenCalled();
  });

  it('renders OrderConfirmationScreen for valid order ID and fallback for invalid ID (including reduced motion)', async () => {
    jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(true);
    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ id: demoOrders[0].id });

    const validRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderConfirmationScreen />
      </SafeAreaProvider>,
    );
    expect(validRender.getByText('Demo Order Confirmed!')).toBeTruthy();
    expect(validRender.getByTestId('order-confirmation-card')).toBeTruthy();

    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ id: 'INVALID-ID' });
    const invalidRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderConfirmationScreen />
      </SafeAreaProvider>,
    );
    expect(invalidRender.getByTestId('order-not-found')).toBeTruthy();
  });

  it('renders OrdersTabScreen with persisted orders and navigates to view or track', async () => {
    await useOrderStore.getState().addOrder({
      ...demoOrders[0],
      id: 'ZF-DEMO-ACTIVE-1',
      submissionAttemptId: 'ATT-ACTIVE-1',
      status: 'ORDER_PLACED',
    });

    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrdersTabScreen />
      </SafeAreaProvider>,
    );

    expect(getByTestId(`order-history-card-${demoOrders[0].id}`)).toBeTruthy();
    await fireEvent.press(getByTestId(`view-order-${demoOrders[0].id}`));
    expect(router.push).toHaveBeenCalledWith(`/orders/${demoOrders[0].id}`);

    await fireEvent.press(getByTestId('track-order-ZF-DEMO-ACTIVE-1'));
    expect(router.push).toHaveBeenCalledWith('/tracking/ZF-DEMO-ACTIVE-1');
  });

  it('renders OrderTrackingScreen with local order snapshot', async () => {
    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ orderId: demoOrders[0].id });

    const { getAllByText, getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderTrackingScreen />
      </SafeAreaProvider>,
    );

    expect(getAllByText(demoOrders[0].restaurantName).length).toBeGreaterThan(0);
    expect(getByText('Order Progress')).toBeTruthy();
  });
});
