import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  CartCheckoutBar,
  DeliveryCompletionCard,
  DeliveryPreferenceCard,
  DeliveryTimingCard,
  LiveETACard,
  PlaceOrderBar,
  PromotionCarousel,
  SearchResultTabs,
} from '@/components';
import { demoRepository } from '@/services';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 15 Final Integration: Application-Wide Motion Wiring', () => {
  it('renders PromotionCarousel with VelocityTiltCard and SearchResultTabs with AnimatedSegmentedControl', async () => {
    const onSelectTab = jest.fn();
    const promotions = demoRepository.getPromotions().slice(0, 2);
    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <PromotionCarousel promotions={promotions} isActive={false} />
        <SearchResultTabs
          activeTab="restaurants"
          restaurantCount={5}
          dishCount={12}
          onSelectTab={onSelectTab}
        />
      </SafeAreaProvider>,
    );

    expect(getByText('Restaurants (5)')).toBeTruthy();
    await fireEvent.press(getByTestId('search-tab-dishes'));
    expect(onSelectTab).toHaveBeenCalledWith('dishes');
  });

  it('wires MorphingProgressButton into PlaceOrderBar and MagneticButton into CartCheckoutBar', async () => {
    const onPlaceOrder = jest.fn();
    const onProceed = jest.fn();
    const { getByTestId, getByText, rerender } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <CartCheckoutBar totalPayable={249} totalItems={2} onProceedToCheckout={onProceed} />
        <PlaceOrderBar
          totalPayable={249}
          paymentMethod={{
            id: 'upi',
            type: 'demo_upi',
            title: 'Demo UPI',
            subtitle: 'Instant simulated UPI',
            iconName: 'flash-outline',
            isSimulated: true,
          }}
          checkoutStatus="idle"
          onPlaceOrder={onPlaceOrder}
        />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByText('Proceed to Checkout'));
    expect(onProceed).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId('place-order-button'));
    expect(onPlaceOrder).toHaveBeenCalledTimes(1);

    await rerender(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <PlaceOrderBar
          totalPayable={249}
          paymentMethod={null}
          checkoutStatus="processing_payment"
          onPlaceOrder={onPlaceOrder}
        />
      </SafeAreaProvider>,
    );
    expect(getByText('Simulating Payment...')).toBeTruthy();
  });

  it('wires Tap Pill Glide, AnimatedIconTransition, and StagedFocusContainer in Pooling, Timing, and Tracking', async () => {
    const onSelectMode = jest.fn();
    const onSelectImmediate = jest.fn();
    const onOpenScheduleSheet = jest.fn();

    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <DeliveryPreferenceCard selectedMode="campus_pool" onSelectMode={onSelectMode} />
        <DeliveryTimingCard
          deliveryTiming="IMMEDIATE"
          schedulingQuote={null}
          requestedDeliveryIso={null}
          onSelectImmediate={onSelectImmediate}
          onOpenScheduleSheet={onOpenScheduleSheet}
          onOpenInfo={jest.fn()}
        />
        <LiveETACard
          status="OUT_FOR_DELIVERY"
          etaMinutes={14}
          arrivalWindowLabel="1:15 PM – 1:25 PM"
        />
        <DeliveryCompletionCard
          destinationLabel="Boys Hostel Gate 2"
          reviewEligible
          onViewOrderDetails={jest.fn()}
          onRateOrder={jest.fn()}
        />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByTestId('delivery-mode-pill-standard'));
    expect(onSelectMode).toHaveBeenCalledWith('standard');

    await fireEvent.press(getByTestId('delivery-timing-pill-SCHEDULED'));
    expect(onOpenScheduleSheet).toHaveBeenCalledTimes(1);

    expect(getByText('Arriving in 14 minutes')).toBeTruthy();
    expect(getByText('Simulated Delivery Completed!')).toBeTruthy();
  });
});
