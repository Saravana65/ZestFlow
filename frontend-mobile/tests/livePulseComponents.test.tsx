import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';
import * as Reanimated from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import OrderReviewScreen from '@/app/review/[orderId]';
import DishReviewsScreen from '@/app/reviews/dish/[id]';
import RestaurantReviewsScreen from '@/app/reviews/restaurant/[id]';
import {
  KitchenQualityBreakdown,
  LivePulseCard,
  OrderHistoryCard,
  RatingComparisonCard,
} from '@/components';
import { demoOrders } from '@/data/demoData';
import { aggregateEntityReviews } from '@/services';
import { useOrderStore, useReviewStore } from '@/stores';

const expoRouter = require('expo-router');

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 13: Live-Pulse & Review UI Components and Screens', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useReviewStore.getState().resetReviews();
    useOrderStore.getState().resetOrders();
  });

  it('submits restaurant review on OrderReviewScreen and renders ReviewConfirmationCard with reduced motion', async () => {
    jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(true);
    const delivered = {
      ...demoOrders[0],
      id: 'ZF-REV-UI-1',
      submissionAttemptId: 'ATT-REV-UI-1',
      status: 'DELIVERED' as const,
      deliveredAtIso: new Date().toISOString(),
      reviewSubmitted: false,
      restaurantReviewSubmitted: false,
      reviewedFoodItemIds: [],
    };
    await useOrderStore.getState().addOrder(delivered);
    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ orderId: delivered.id });

    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderReviewScreen />
      </SafeAreaProvider>,
    );

    expect(getByTestId('restaurant-rating-card')).toBeTruthy();
    await fireEvent.press(getByTestId('rest-star-5'));
    await fireEvent.press(getByText('Submit Review'));

    await waitFor(() => {
      expect(getByTestId('review-confirmation-card')).toBeTruthy();
    });
    expect(useReviewStore.getState().reviews).toHaveLength(1);
  });

  it('blocks review screen for undelivered orders', async () => {
    const active = {
      ...demoOrders[0],
      id: 'ZF-REV-INELIG-1',
      submissionAttemptId: 'ATT-INELIG-1',
      status: 'PREPARING' as const,
      deliveredAtIso: undefined,
    };
    await useOrderStore.getState().addOrder(active);
    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ orderId: active.id });

    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderReviewScreen />
      </SafeAreaProvider>,
    );

    expect(getByTestId('review-ineligible-order')).toBeTruthy();
  });

  it('renders LivePulseCard, RatingComparisonCard, and KitchenQualityBreakdown accurately', async () => {
    const nowMs = Date.now();
    const agg = aggregateEntityReviews({
      entityId: 'rest-1',
      entityType: 'restaurant',
      reviews: [
        {
          id: 'r-ui-1',
          orderId: 'ZF-1',
          restaurantId: 'rest-1',
          branchId: 'rest-1-b1',
          reviewType: 'RESTAURANT',
          overallRating: 5,
          aspects: { taste: 5, packaging: 4 },
          selectedTags: ['great_taste'],
          sentiment: 'positive',
          createdAtIso: new Date(nowMs - 3600_000).toISOString(),
          verificationStatus: 'VERIFIED_SIMULATION_ORDER',
          clockDomain: 'system',
          provenance: 'user_local_simulation',
          isDemoData: true,
        },
      ],
      nowMs,
    });

    const { getByTestId, getAllByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <LivePulseCard aggregate={agg} onPressInfo={jest.fn()} />
        <RatingComparisonCard
          catalogueDemoRating={4.3}
          catalogueCountLabel="1K+ ratings"
          aggregate={agg}
        />
        <KitchenQualityBreakdown aggregate={agg} />
      </SafeAreaProvider>,
    );

    expect(getByTestId('live-pulse-card')).toBeTruthy();
    expect(getByTestId('rating-comparison-card')).toBeTruthy();
    expect(getByTestId('kitchen-quality-breakdown')).toBeTruthy();
    expect(getAllByText('Not enough feedback').length).toBeGreaterThan(0);
  });

  it('renders RestaurantReviewsScreen, DishReviewsScreen, and OrderHistoryCard review actions', async () => {
    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ id: demoOrders[0].restaurantId });
    const restScreen = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <RestaurantReviewsScreen />
      </SafeAreaProvider>,
    );
    expect(restScreen.getByTestId('rating-comparison-card')).toBeTruthy();

    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({
      id: demoOrders[0].items[0].foodItemId,
    });
    const dishScreen = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <DishReviewsScreen />
      </SafeAreaProvider>,
    );
    expect(dishScreen.getByTestId('live-pulse-card')).toBeTruthy();

    const unreviewed = { ...demoOrders[0], status: 'DELIVERED' as const, reviewSubmitted: false };
    const reviewed = { ...demoOrders[0], id: 'ZF-DONE-2', status: 'DELIVERED' as const, reviewSubmitted: true };
    const histRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderHistoryCard order={unreviewed} onViewOrder={jest.fn()} onTrackOrder={jest.fn()} />
        <OrderHistoryCard order={reviewed} onViewOrder={jest.fn()} onTrackOrder={jest.fn()} />
      </SafeAreaProvider>,
    );
    expect(histRender.getByTestId(`rate-order-${unreviewed.id}`)).toBeTruthy();
    expect(histRender.getByTestId(`reviewed-badge-${reviewed.id}`)).toBeTruthy();
  });
});
