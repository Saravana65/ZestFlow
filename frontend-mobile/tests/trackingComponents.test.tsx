import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import * as Reanimated from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import OrderTrackingScreen from '@/app/tracking/[orderId]';
import {
  DeliveryCompletionCard,
  DeliveryHelpSheet,
  OrderHistoryCard,
} from '@/components';
import { demoOrders } from '@/data/demoData';
import { demoTrackingService } from '@/services';
import { useOrderStore } from '@/stores';

const expoRouter = require('expo-router');

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 12: Tracking UI Components & Screen Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useOrderStore.getState().resetOrders();
  });

  it('renders OrderTrackingScreen with DeliveryMap, LiveETACard, DeliveryUpdateBanner, and TrackingBottomSheet', async () => {
    const activeOrder = {
      ...demoOrders[0],
      id: 'ZF-UI-TRACK-1',
      submissionAttemptId: 'ATT-UI-TRACK-1',
      status: 'OUT_FOR_DELIVERY' as const,
      placedAtIso: new Date(Date.now() - 14 * 60 * 1000).toISOString(),
    };
    await useOrderStore.getState().addOrder(activeOrder);

    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ orderId: activeOrder.id });

    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderTrackingScreen />
      </SafeAreaProvider>,
    );

    expect(getByTestId('geographic-tracking-map')).toBeTruthy();
    expect(getByTestId('live-eta-card')).toBeTruthy();
    expect(getByTestId('delivery-update-banner')).toBeTruthy();
    expect(getByTestId('tracking-bottom-sheet')).toBeTruthy();
    expect(getByTestId('delivery-tracking-google-map')).toBeTruthy();

    // Collapsing & expanding bottom sheet works smoothly
    await fireEvent.press(getByTestId('tracking-sheet-toggle'));
  });

  it('renders invalid order fallback when orderId does not exist', async () => {
    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ orderId: 'NO-SUCH-ORDER' });

    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderTrackingScreen />
      </SafeAreaProvider>,
    );

    expect(getByTestId('tracking-order-not-found')).toBeTruthy();
  });

  it('renders DeliveryCompletionCard (with reduced motion) and DeliveryHelpSheet', async () => {
    jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(true);
    const snapshot = demoTrackingService.getTrackingSnapshot(demoOrders[0]);
    const onViewDetails = jest.fn();
    const onRate = jest.fn();

    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <DeliveryCompletionCard
          deliveredAtIso={demoOrders[0].placedAtIso}
          destinationLabel={demoOrders[0].deliveryLocation.label}
          reviewEligible
          onViewOrderDetails={onViewDetails}
          onRateOrder={onRate}
        />
        <DeliveryHelpSheet
          visible
          order={demoOrders[0]}
          snapshot={snapshot}
          onClose={jest.fn()}
        />
      </SafeAreaProvider>,
    );

    expect(getByTestId('delivery-completion-card')).toBeTruthy();
    expect(getByTestId('delivery-help-sheet')).toBeTruthy();
    expect(getByText('Simulated Delivery Completed!')).toBeTruthy();

    await fireEvent.press(getByText('Rate Your Order (Phase 13 Preview)'));
    expect(onRate).toHaveBeenCalled();
  });

  it('displays live ETA on active OrderHistoryCard', async () => {
    const activeOrder = {
      ...demoOrders[0],
      id: 'ZF-ACTIVE-HIST-1',
      submissionAttemptId: 'ATT-ACTIVE-HIST-1',
      status: 'OUT_FOR_DELIVERY' as const,
      placedAtIso: new Date(Date.now() - 13 * 60 * 1000).toISOString(),
    };

    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderHistoryCard
          order={activeOrder}
          onViewOrder={jest.fn()}
          onTrackOrder={jest.fn()}
        />
      </SafeAreaProvider>,
    );

    expect(getByText(/ETA \d+m/)).toBeTruthy();
  });
});
