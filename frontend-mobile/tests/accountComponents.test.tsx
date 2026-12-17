import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import OrdersTabScreen from '@/app/(tabs)/orders';
import ProfileTabScreen from '@/app/(tabs)/profile';
import SavedAddressesScreen from '@/app/addresses/index';
import FavouritesScreen from '@/app/favourites';
import HelpSupportScreen from '@/app/help/index';
import OrderDetailsScreen from '@/app/orders/[id]';
import MyReviewsScreen from '@/app/profile/reviews';
import RecentlyViewedScreen from '@/app/recently-viewed';
import AboutPrototypeScreen from '@/app/settings/about';
import SettingsScreen from '@/app/settings/index';
import { demoOrders } from '@/data/demoData';
import { demoRepository } from '@/services';
import {
  useFavoritesStore,
  useLocationStore,
  useOrderStore,
  useProfileStore,
  useSearchStore,
} from '@/stores';

const expoRouter = require('expo-router');

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 14: Profile, Order History, Addresses, Favourites & Settings UI', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useProfileStore.getState().resetProfile();
    useLocationStore.getState().resetLocationState();
    useOrderStore.getState().resetOrders();
    useFavoritesStore.getState().clearFavorites();
    useSearchStore.getState().resetSearchHistory();
  });

  it('renders ProfileTabScreen and navigates to account routes', async () => {
    const { getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <ProfileTabScreen />
      </SafeAreaProvider>,
    );

    expect(getByTestId('profile-header')).toBeTruthy();
    await fireEvent.press(getByTestId('edit-profile-button'));
    expect(router.push).toHaveBeenCalledWith('/profile/edit');

    await fireEvent.press(getByTestId('profile-saved-addresses'));
    expect(router.push).toHaveBeenCalledWith('/addresses');
  });

  it('filters and searches OrdersTabScreen', async () => {
    const { getByTestId, queryByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrdersTabScreen />
      </SafeAreaProvider>,
    );

    expect(getByTestId(`order-history-card-${demoOrders[0].id}`)).toBeTruthy();
    await fireEvent.press(getByTestId('orders-filter-cancelled'));
    expect(queryByTestId(`order-history-card-${demoOrders[0].id}`)).toBeNull();
    expect(getByTestId('orders-empty-state')).toBeTruthy();
  });

  it('renders OrderDetailsScreen for valid and invalid IDs', async () => {
    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ id: demoOrders[0].id });
    const validRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderDetailsScreen />
      </SafeAreaProvider>,
    );
    expect(validRender.getByText(`Order ${demoOrders[0].id}`)).toBeTruthy();
    expect(validRender.getByText('Reorder Items')).toBeTruthy();

    jest.spyOn(expoRouter, 'useLocalSearchParams').mockReturnValue({ id: 'UNKNOWN-ID' });
    const invalidRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <OrderDetailsScreen />
      </SafeAreaProvider>,
    );
    expect(invalidRender.getByTestId('order-details-not-found')).toBeTruthy();
  });

  it('renders SavedAddressesScreen, FavouritesScreen, RecentlyViewedScreen, MyReviewsScreen, Help, Settings, and About', async () => {
    const rest = demoRepository.getRestaurants()[0];
    useFavoritesStore.getState().toggleFavorite(rest.id);
    useSearchStore.getState().addRecentRestaurant(rest.id);

    const addrRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <SavedAddressesScreen />
      </SafeAreaProvider>,
    );
    expect(addrRender.getByText('Saved Addresses')).toBeTruthy();

    const favRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <FavouritesScreen />
      </SafeAreaProvider>,
    );
    expect(favRender.getByText(rest.name)).toBeTruthy();

    const recentRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <RecentlyViewedScreen />
      </SafeAreaProvider>,
    );
    expect(recentRender.getByText(rest.name)).toBeTruthy();

    const revRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <MyReviewsScreen />
      </SafeAreaProvider>,
    );
    expect(revRender.getByTestId('review-list-empty')).toBeTruthy();

    const helpRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <HelpSupportScreen />
      </SafeAreaProvider>,
    );
    expect(helpRender.getByText('Help & Support (Prototype)')).toBeTruthy();

    const settingsRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <SettingsScreen />
      </SafeAreaProvider>,
    );
    expect(settingsRender.getByTestId('settings-clear-searches')).toBeTruthy();

    const aboutRender = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <AboutPrototypeScreen />
      </SafeAreaProvider>,
    );
    expect(aboutRender.getByText('ZestFlow-Mobile v1.0.0')).toBeTruthy();
  });
});
