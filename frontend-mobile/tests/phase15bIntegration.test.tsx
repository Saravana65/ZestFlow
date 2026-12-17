import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import OrdersTabScreen from '@/app/(tabs)/orders';
import {
  AnimatedNumber,
  KitchenQualityBreakdown,
  OrderConfirmationCard,
  RestaurantNavigationHeader,
} from '@/components';
import { calculateCartBill, demoRepository } from '@/services';
import { useFavoritesStore } from '@/stores';
import { formatINR } from '@/utils';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 15B: Application-Wide Motion & AnimatedNumber', () => {
  beforeEach(() => {
    useFavoritesStore.getState().clearFavorites();
  });

  it('renders AnimatedNumber with authoritative formatted text and updates cleanly under reduced motion', async () => {
    const { getByTestId, getByText, rerender } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <AnimatedNumber
          value={249}
          formatter={formatINR}
          forceReducedMotion
          testID="anim-price"
        />
      </SafeAreaProvider>,
    );

    expect(getByText('₹249')).toBeTruthy();
    expect(getByTestId('anim-price').props.accessibilityLabel).toBe('₹249');

    await rerender(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <AnimatedNumber
          value={199}
          formatter={formatINR}
          forceReducedMotion
          testID="anim-price"
        />
      </SafeAreaProvider>,
    );
    expect(getByText('₹199')).toBeTruthy();
  });

  it('synchronizes AnimatedFavouriteButton in RestaurantNavigationHeader with useFavoritesStore', async () => {
    const restaurant = demoRepository.getRestaurants()[0];
    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <RestaurantNavigationHeader
          restaurant={restaurant}
          onBackPress={jest.fn()}
          onSearchPress={jest.fn()}
        />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByTestId(`rest-header-fav-${restaurant.id}`));
    expect(useFavoritesStore.getState().isFavorite(restaurant.id)).toBe(true);
  });

  it('renders MaskedReveal in OrderConfirmationCard and KitchenQualityBreakdown', async () => {
    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderConfirmationCard
          order={{
            id: 'ord-1',
            submissionAttemptId: 'att-1',
            restaurantId: 'rest-1',
            restaurantName: 'Saffron Biryani',
            items: [],
            appliedCoupon: null,
            deliveryLocation: demoRepository.getCampusLocations()[0],
            deliveryPreference: { mode: 'standard', leaveAtDoor: false, avoidCalling: false },
            deliveryMode: 'STANDARD',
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
            bill: calculateCartBill([], null, null),
            estimatedEtaMinutes: 25,
            placedAtIso: '2026-12-16T12:00:00.000Z',
            orderSource: 'zestflow_mobile_prototype',
            isDemoData: true,
            reviewSubmitted: false,
          }}
        />
        <KitchenQualityBreakdown
          aggregate={{
            entityId: 'rest-1',
            entityType: 'restaurant',
            livePulseScore: 4.5,
            historicalAverage: 4.3,
            eligibleRecentCount: 3,
            totalLocalCount: 3,
            confidenceState: 'SUFFICIENT_RECENT_DATA',
            windowHours: 48,
            aspectAverages: {
              taste: 4.5,
              freshness: 4.4,
              packaging: 4.6,
              portion: 4.2,
              preparationExperience: 4.5,
            },
            topTags: [],
          }}
        />
      </SafeAreaProvider>,
    );

    expect(getByText('Demo Order Confirmed!')).toBeTruthy();
    expect(getByText('Kitchen Quality Breakdown (48h)')).toBeTruthy();
  });

  it('opens OriginAwareMenu from OrdersTabScreen sort button and updates sort selection', async () => {
    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrdersTabScreen />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByTestId('orders-sort-toggle'));
    await fireEvent.press(getByTestId('origin-menu-item-oldest'));
    expect(getByText('Oldest')).toBeTruthy();
  });
});
