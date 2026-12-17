import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import CartScreen from '@/app/cart';
import {
  BillDetails,
  CartCheckoutBar,
  CookingInstructions,
  CouponSelectionSheet,
  FoodCustomizationSheet,
} from '@/components';
import { catalogueFoodItems, CUSTOMIZATION_PROFILES } from '@/data';
import {
  buildSelectionsFromMap,
  calculateCartBill,
  demoRepository,
} from '@/services';
import { useCartStore } from '@/stores';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 8: Customization Sheet & Cart UI Components', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useCartStore.getState().clearCart();
  });

  it('renders EmptyCart in CartScreen when cart is empty and navigates to Food', async () => {
    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <CartScreen />
      </SafeAreaProvider>,
    );

    expect(getByText('Your cart is empty')).toBeTruthy();
    await fireEvent.press(getByText('Browse Food'));
    expect(router.replace).toHaveBeenCalledWith('/(tabs)/food');
  });

  it('renders populated CartScreen with restaurant header, instructions, bill details, and checkout CTA', async () => {
    const rest = demoRepository.getRestaurantById('rest-saffron-kitchen')!;
    const dish = demoRepository
      .getFoodItems(rest.id)
      .find((i) => i.isAvailable && i.customizationAvailable)!;
    const profile = CUSTOMIZATION_PROFILES.find((p) => p.id === 'prof-biryani')!;
    const sel = buildSelectionsFromMap(profile, {
      'grp-biryani-portion': ['opt-bir-dbl'],
      'grp-biryani-spice': ['opt-bir-med'],
    });

    useCartStore.getState().tryAddItem(dish, sel, 1);

    const { getAllByText, getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <CartScreen />
      </SafeAreaProvider>,
    );

    expect(getAllByText(rest.name).length).toBeGreaterThanOrEqual(1);
    expect(getByText(dish.name)).toBeTruthy();
    expect(getByText('Bill Details (Illustrative Demo)')).toBeTruthy();

    await fireEvent.press(getByText('Proceed to Checkout'));
    expect(router.push).toHaveBeenCalledWith('/checkout');
  });

  it('allows selecting options in FoodCustomizationSheet and confirms add', async () => {
    const biryani = catalogueFoodItems.find(
      (i) => i.isAvailable && i.foodCategory === 'Biryani' && i.customizationAvailable,
    )!;
    const onConfirmAdd = jest.fn();

    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <FoodCustomizationSheet
          visible
          item={biryani}
          onClose={jest.fn()}
          onConfirmAdd={onConfirmAdd}
        />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByText('Double Serving'));
    await fireEvent.press(getByText('Extra Boiled Egg'));
    await fireEvent.press(getByText(/Add item —/));

    expect(onConfirmAdd).toHaveBeenCalledTimes(1);
    const [, selections, qty] = onConfirmAdd.mock.calls[0];
    expect(qty).toBe(1);
    expect(selections.some((s: { optionNames: string[] }) => s.optionNames.includes('Double Serving'))).toBe(true);
  }, 15000);

  it('renders CookingInstructions, CouponSelectionSheet, BillDetails, and CartCheckoutBar', async () => {
    const onCookChange = jest.fn();
    const onApplyCoupon = jest.fn();
    const dish = demoRepository.getFoodItems('rest-saffron-kitchen')[0];
    useCartStore.getState().tryAddItem(dish, [], 2);
    const bill = calculateCartBill(useCartStore.getState().items, null, dish.restaurantId);

    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <CookingInstructions value="" onChangeText={onCookChange} />
        <BillDetails bill={bill} />
        <CartCheckoutBar
          totalPayable={bill.totalPayable}
          totalItems={2}
          onProceedToCheckout={jest.fn()}
        />
        <CouponSelectionSheet
          visible
          subtotal={500}
          restaurantId={dish.restaurantId}
          appliedCoupon={null}
          onClose={jest.fn()}
          onApplyCoupon={onApplyCoupon}
        />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByText('+ Less spicy'));
    expect(onCookChange).toHaveBeenCalledWith('Less spicy');
    expect(getByText('CAMPUS50')).toBeTruthy();
  }, 15000);
});
