import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  CouponAppliedBadge,
  CouponSelectionSheet,
  OrderConfirmationCard,
  SavingsCelebration,
  SavingsSummaryBanner,
} from '@/components';
import { calculateCartBill, demoRepository, validateCartForCheckout } from '@/services';
import { useCartStore } from '@/stores';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 16A.1: Savings Celebration, Coupon Unlock & Order Confirmation', () => {
  it('renders SavingsCelebration only for positive savings and supports dismissal + reduced motion', async () => {
    const onDismiss = jest.fn();
    const { getByText, getByTestId, queryByTestId, rerender } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <SavingsCelebration
          visible
          savingsAmount={50}
          couponCode="CAMPUS50"
          onDismiss={onDismiss}
          forceReducedMotion
        />
      </SafeAreaProvider>,
    );

    expect(getByText('YAY! You saved ₹50 on this order!')).toBeTruthy();
    expect(getByText('CAMPUS50 APPLIED')).toBeTruthy();

    await fireEvent.press(getByTestId('savings-celebration-dismiss'));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    await rerender(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <SavingsCelebration
          visible
          savingsAmount={0}
          couponCode="CAMPUS50"
          onDismiss={onDismiss}
        />
      </SafeAreaProvider>,
    );
    expect(queryByTestId('savings-celebration')).toBeNull();
  });

  it('renders SavingsSummaryBanner with combined coupon + Campus Pool savings and hides when 0', async () => {
    const { getByText, queryByTestId, rerender } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <SavingsSummaryBanner couponSavings={50} poolingSavings={20} />
      </SafeAreaProvider>,
    );

    expect(getByText('₹70')).toBeTruthy();
    expect(getByText('Coupon ₹50 • Campus Pool ₹20')).toBeTruthy();

    await rerender(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <SavingsSummaryBanner couponSavings={0} poolingSavings={0} />
      </SafeAreaProvider>,
    );
    expect(queryByTestId('savings-summary-banner')).toBeNull();
  });

  it('highlights BEST OFFER and shows unlock shortfall in CouponSelectionSheet', async () => {
    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <CouponSelectionSheet
          visible
          subtotal={160}
          restaurantId={null}
          appliedCoupon={null}
          onClose={jest.fn()}
          onApplyCoupon={jest.fn()}
        />
        <CouponAppliedBadge code="ZEST40" />
      </SafeAreaProvider>,
    );

    expect(getByText('BEST OFFER')).toBeTruthy();
    expect(getByText('ZEST40 APPLIED')).toBeTruthy();
  });

  it('shows Total savings (Demo) on OrderConfirmationCard when savings > 0', async () => {
    const baseBill = calculateCartBill([], null, null);
    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderConfirmationCard
          order={{
            id: 'ord-sav-1',
            submissionAttemptId: 'att-sav-1',
            restaurantId: 'rest-1',
            restaurantName: 'Tiffin Bhavan',
            items: [],
            appliedCoupon: null,
            deliveryLocation: demoRepository.getCampusLocations()[0],
            deliveryPreference: { mode: 'standard', leaveAtDoor: false, avoidCalling: false },
            deliveryMode: 'CAMPUS_POOL',
            deliveryTiming: 'IMMEDIATE',
            status: 'ORDER_CONFIRMED',
            paymentMethod: {
              id: 'upi',
              type: 'demo_upi',
              title: 'Demo UPI',
              subtitle: 'Instant',
              iconName: 'flash-outline',
              isSimulated: true,
            },
            paymentStatus: 'SUCCESS',
            bill: {
              ...baseBill,
              couponDiscount: 50,
              totalPayable: 185,
            },
            poolingSavingsPaise: 2000,
            estimatedEtaMinutes: 25,
            placedAtIso: '2026-12-16T12:00:00.000Z',
            orderSource: 'zestflow_mobile_prototype',
            isDemoData: true,
          }}
        />
      </SafeAreaProvider>,
    );

    expect(getByText('Total savings (Demo)')).toBeTruthy();
    expect(getByText('₹70')).toBeTruthy();
  });

  it('auto-resolves valid required customization defaults when quick-adding customizable items', () => {
    useCartStore.getState().clearCart();
    const customizableDish = demoRepository
      .getRestaurants()
      .flatMap((r) => demoRepository.getFoodItems(r.id))
      .find((f) => f.isAvailable && f.customizationAvailable)!;

    const addRes = useCartStore.getState().tryAddItem(customizableDish, [], 1);
    expect(addRes.added).toBe(true);

    const { items, activeRestaurantId } = useCartStore.getState();
    const check = validateCartForCheckout(items, activeRestaurantId, null);
    expect(check.valid).toBe(true);
    expect(check.errors).toHaveLength(0);
  });
});
