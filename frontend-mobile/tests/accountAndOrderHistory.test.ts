import { demoOrders } from '@/data/demoData';
import { demoRepository, prepareReorder } from '@/services';
import {
  useCartStore,
  useFavoritesStore,
  useLocationStore,
  useOrderStore,
  useProfileStore,
  useSearchStore,
} from '@/stores';

describe('Phase 14: Profile, Saved Addresses, Order Cancellation & Reorder Service', () => {
  beforeEach(() => {
    useProfileStore.getState().resetProfile();
    useLocationStore.getState().resetLocationState();
    useOrderStore.getState().resetOrders();
    useCartStore.getState().clearCart();
    useFavoritesStore.getState().clearFavorites();
    useSearchStore.getState().resetSearchHistory();
  });

  it('updates and resets local profile and notification preferences', () => {
    useProfileStore.getState().updateProfile({
      displayName: 'Aarav Sharma',
      dietaryPreference: 'veg',
      preferCampusPool: true,
    });
    useProfileStore.getState().updateNotifications({ demoPromotions: true });

    const p = useProfileStore.getState().profile;
    expect(p.displayName).toBe('Aarav Sharma');
    expect(p.dietaryPreference).toBe('veg');
    expect(p.preferCampusPool).toBe(true);
    expect(p.notifications.demoPromotions).toBe(true);

    useProfileStore.getState().resetProfile();
    expect(useProfileStore.getState().profile.displayName).toBe('Campus Student');
  });

  it('manages saved campus addresses without mutating historical order delivery addresses', async () => {
    const historicalOrder = demoOrders[0];
    const originalHistoricalLabel = historicalOrder.deliveryLocation.label;
    const baseLoc = demoRepository.getCampusLocations()[2];

    useLocationStore.getState().addOrUpdateSavedLocation(
      { ...baseLoc, id: 'saved-custom-1', label: 'My Hostel Gate' },
      true,
    );
    expect(useLocationStore.getState().selectedLocation?.label).toBe('My Hostel Gate');

    useLocationStore.getState().removeSavedLocation('saved-custom-1');
    expect(useLocationStore.getState().savedLocations.some((l) => l.id === 'saved-custom-1')).toBe(false);
    expect(useOrderStore.getState().getOrderById(historicalOrder.id)?.deliveryLocation.label).toBe(
      originalHistoricalLabel,
    );
  });

  it('cancels eligible scheduled/confirmed orders, releases slot capacity, and blocks delivered cancellation', async () => {
    const scheduledOrder = {
      ...demoOrders[0],
      id: 'ZF-CANCEL-1',
      submissionAttemptId: 'ATT-CANCEL-1',
      status: 'SCHEDULED_HOLD' as const,
      deliveryTiming: 'SCHEDULED' as const,
      schedulingQuoteSnapshot: {
        quoteId: 'SCHED-1',
        restaurantId: demoOrders[0].restaurantId,
        campusLocationId: demoOrders[0].deliveryLocation.id,
        cartFingerprint: 'fp',
        deliveryMode: 'STANDARD' as const,
        deliveryTiming: 'SCHEDULED' as const,
        requestedDeliveryIso: '2026-12-16T13:00:00+05:30',
        dateKey: '2026-12-16',
        slotId: 'SLOT-2026-12-16-1300',
        arrivalWindow: { startIso: '', endIso: '', label: '12:55 PM – 1:05 PM' },
        timeline: {
          kotTriggerIso: '',
          foodReadyIso: '',
          riderApproachStartIso: '',
          riderPickupIso: '',
          deliveryHandoverIso: '',
          prepMinutes: 10,
          riderApproachMinutes: 8,
          transitMinutes: 8,
          handoverMinutes: 3,
          bufferMinutes: 4,
          totalLeadTimeMinutes: 25,
          freshnessExposureMinutes: 15,
        },
        createdAtIso: '',
        expiresAtIso: '',
        eligibility: 'ELIGIBLE' as const,
        eligibilityTitle: 'OK',
        eligibilityMessage: 'OK',
        schedulingFeePaise: 0,
        scenarioId: 'standard_scheduled_success' as const,
        isDemoData: true as const,
      },
    };
    await useOrderStore.getState().addOrder(scheduledOrder);
    expect(
      useOrderStore.getState().getBookedSlotCount(demoOrders[0].restaurantId, 'SLOT-2026-12-16-1300'),
    ).toBe(1);

    const cancelRes = useOrderStore.getState().cancelOrder(scheduledOrder.id, 'Plans changed');
    expect(cancelRes.ok).toBe(true);
    expect(useOrderStore.getState().getOrderById(scheduledOrder.id)?.status).toBe('CANCELLED');
    expect(
      useOrderStore.getState().getBookedSlotCount(demoOrders[0].restaurantId, 'SLOT-2026-12-16-1300'),
    ).toBe(0);

    // Delivered order cannot be cancelled
    const deliveredRes = useOrderStore.getState().cancelOrder(demoOrders[0].id);
    expect(deliveredRes.ok).toBe(false);
  });

  it('prepares reorder preview detecting restaurant availability, price changes, unavailable items, and cart conflicts', () => {
    const order = demoOrders[0];
    const preview = prepareReorder(order, 'other-restaurant-id');
    expect(preview.hasCartConflict).toBe(true);
    expect(preview.restaurantName).toBe(order.restaurantName);

    const missingItemOrder = {
      ...order,
      items: [
        ...order.items,
        {
          ...order.items[0],
          lineId: 'missing-line',
          foodItemId: 'NON-EXISTENT-FOOD',
          name: 'Discontinued Dish',
        },
      ],
    };
    const previewWithMissing = prepareReorder(missingItemOrder, null);
    expect(previewWithMissing.unavailableLines).toHaveLength(1);
    expect(previewWithMissing.unavailableLines[0].snapshot.name).toBe('Discontinued Dish');
  });

  it('clears search history and recently viewed independently without deleting orders', () => {
    useSearchStore.getState().addRecentQuery('biryani');
    useSearchStore.getState().addRecentRestaurant('rest-1');
    useSearchStore.getState().clearRecentlyViewed();
    expect(useSearchStore.getState().recentRestaurantIds).toHaveLength(0);
    expect(useSearchStore.getState().recentQueries).toEqual(['biryani']);
    expect(useOrderStore.getState().orders.length).toBeGreaterThan(0);
  });
});
