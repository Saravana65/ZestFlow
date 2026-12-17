import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import OrderConfirmationScreen from '@/app/order-confirmation/[id]';
import OrderTrackingScreen from '@/app/tracking/[orderId]';
import {
  DeliveryTimingCard,
  OrderHistoryCard,
  ScheduleDeliverySheet,
  SchedulingEligibilityMessage,
  TimelyOrderingInfoSheet,
} from '@/components';
import { getCustomizationProfileForFoodItem } from '@/data';
import { demoOrders } from '@/data/demoData';
import { demoRepository, demoSchedulingService } from '@/services';
import { useCartStore, useOrderStore } from '@/stores';
import {
  createFixedClock,
  epochMsToISTIso,
  istDateTimeToEpochMs,
} from '@/utils';

const expoRouter = require('expo-router');
const demoCampusLocations = demoRepository.getCampusLocations();

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

function pickTestRestaurantAndItem() {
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

describe('Phase 11: Timely Ordering UI Components & Screens', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useCartStore.getState().clearCart();
    useOrderStore.getState().resetOrders();
  });

  it('renders DeliveryTimingCard and triggers Immediate / Schedule / Info callbacks', async () => {
    const onImmediate = jest.fn();
    const onOpenSchedule = jest.fn();
    const onOpenInfo = jest.fn();

    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <DeliveryTimingCard
          deliveryTiming="IMMEDIATE"
          schedulingQuote={null}
          requestedDeliveryIso={null}
          onSelectImmediate={onImmediate}
          onOpenScheduleSheet={onOpenSchedule}
          onOpenInfo={onOpenInfo}
        />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByTestId('timing-option-scheduled'));
    expect(onOpenSchedule).toHaveBeenCalled();

    await fireEvent.press(getByTestId('timely-ordering-info-button'));
    expect(onOpenInfo).toHaveBeenCalled();

    await fireEvent.press(getByTestId('timing-option-immediate'));
    expect(onImmediate).toHaveBeenCalled();
  });

  it('renders ScheduleDeliverySheet, selects lunch break preset, and confirms slot', async () => {
    const { restaurant, foodItem } = pickTestRestaurantAndItem();
    useCartStore.getState().tryAddItem(foodItem, [], 1);

    const clock = createFixedClock(istDateTimeToEpochMs(2026, 12, 16, 10, 0));
    const onConfirm = jest.fn();
    const onClose = jest.fn();

    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ScheduleDeliverySheet
          visible
          restaurant={restaurant}
          items={useCartStore.getState().items}
          deliveryLocation={demoCampusLocations[0]}
          deliveryMode="STANDARD"
          initialDateKey="2026-12-16"
          initialSlotId={null}
          initialPresetId={null}
          clock={clock}
          onConfirm={onConfirm}
          onClose={onClose}
        />
      </SafeAreaProvider>,
    );

    expect(getByTestId('delivery-date-selector')).toBeTruthy();
    expect(getByTestId('student-lunch-break-card')).toBeTruthy();

    await fireEvent.press(getByTestId('lunch-preset-lunch_break'));
    await fireEvent.press(getByText('Confirm Delivery Time'));

    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        dateKey: '2026-12-16',
        slotId: 'SLOT-2026-12-16-1300',
      }),
    );
  });

  it('renders TimelyOrderingInfoSheet and SchedulingEligibilityMessage', async () => {
    const { restaurant, foodItem } = pickTestRestaurantAndItem();
    useCartStore.getState().tryAddItem(foodItem, [], 1);
    const clock = createFixedClock(istDateTimeToEpochMs(2026, 12, 16, 12, 40));
    const tooSoonQuote = demoSchedulingService.generateQuote(
      {
        restaurant,
        items: useCartStore.getState().items,
        deliveryLocation: demoCampusLocations[0],
        deliveryMode: 'STANDARD',
        requestedDeliveryIso: epochMsToISTIso(
          istDateTimeToEpochMs(2026, 12, 16, 12, 45),
        ),
      },
      clock,
    );

    const onChangeTime = jest.fn();
    const { getByTestId, getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <SchedulingEligibilityMessage
          quote={tooSoonQuote}
          onChangeTime={onChangeTime}
        />
        <TimelyOrderingInfoSheet visible onClose={jest.fn()} />
      </SafeAreaProvider>,
    );

    expect(getByTestId('timely-ordering-info-sheet')).toBeTruthy();
    expect(getByText('How Timely Ordering Works')).toBeTruthy();
    await fireEvent.press(getByTestId('change-scheduled-time-button'));
    expect(onChangeTime).toHaveBeenCalled();
  });

  it('renders Scheduled badge on OrderHistoryCard, Scheduled confirmation summary, and Scheduled timeline', async () => {
    const scheduledOrder = {
      ...demoOrders[0],
      id: 'ZF-DEMO-SCHED-77',
      submissionAttemptId: 'ATT-SCHED-77',
      status: 'SCHEDULED_HOLD' as const,
      deliveryTiming: 'SCHEDULED' as const,
      requestedDeliveryIso: epochMsToISTIso(
        istDateTimeToEpochMs(2026, 12, 16, 13, 0),
      ),
      estimatedPrepStartIso: epochMsToISTIso(
        istDateTimeToEpochMs(2026, 12, 16, 12, 25),
      ),
      estimatedRiderPickupIso: epochMsToISTIso(
        istDateTimeToEpochMs(2026, 12, 16, 12, 42),
      ),
      estimatedArrivalWindow: {
        startIso: epochMsToISTIso(istDateTimeToEpochMs(2026, 12, 16, 12, 55)),
        endIso: epochMsToISTIso(istDateTimeToEpochMs(2026, 12, 16, 13, 5)),
        label: '12:55 PM – 1:05 PM',
      },
    };

    await useOrderStore.getState().addOrder(scheduledOrder);

    const cardRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderHistoryCard
          order={scheduledOrder}
          onViewOrder={jest.fn()}
          onTrackOrder={jest.fn()}
        />
      </SafeAreaProvider>,
    );
    expect(cardRender.getByTestId(`order-scheduled-badge-${scheduledOrder.id}`)).toBeTruthy();

    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ id: scheduledOrder.id });
    const confRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderConfirmationScreen />
      </SafeAreaProvider>,
    );
    expect(confRender.getByTestId('order-confirmation-scheduled-summary')).toBeTruthy();

    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ orderId: scheduledOrder.id });
    const trackRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderTrackingScreen />
      </SafeAreaProvider>,
    );
    expect(trackRender.getByText('Order Progress')).toBeTruthy();
    expect(trackRender.getByText(/Preparation planned for/)).toBeTruthy();
  });
});
