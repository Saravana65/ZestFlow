import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import SearchScreen from '@/app/search';
import {
  DishSearchCard,
  RestaurantSearchCard,
  SearchEmptyState,
  SearchHistory,
  SearchResultTabs,
  SortBottomSheet,
} from '@/components';
import { searchCatalogue } from '@/services';
import { useCartStore, useFavoritesStore, useSearchStore } from '@/stores';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 6: Search UI Components & Screen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useCartStore.getState().clearCart();
    useFavoritesStore.getState().clearFavorites();
    useSearchStore.getState().resetSearchHistory();
  });

  it('renders SearchScreen discovery state with recent searches and trending searches', async () => {
    useSearchStore.getState().addRecentQuery('Masala Dosa');

    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <SearchScreen />
      </SafeAreaProvider>,
    );

    expect(getByText('Recent Searches')).toBeTruthy();
    expect(getByText('Popular & Trending Searches')).toBeTruthy();
    expect(getByText('Popular Food Categories')).toBeTruthy();
  });

  it('renders SearchHistory and handles query selection & removal', async () => {
    const onSelect = jest.fn();
    const onRemove = jest.fn();
    const onClear = jest.fn();

    const { getByText, getByLabelText } = await render(
      <SearchHistory
        queries={['Biryani', 'Pizza']}
        onSelectQuery={onSelect}
        onRemoveQuery={onRemove}
        onClearAll={onClear}
      />,
    );

    await fireEvent.press(getByText('Biryani'));
    expect(onSelect).toHaveBeenCalledWith('Biryani');

    await fireEvent.press(getByLabelText('Remove Pizza from search history'));
    expect(onRemove).toHaveBeenCalledWith('Pizza');
  });

  it('renders RestaurantSearchCard & DishSearchCard with favourites and cart integration', async () => {
    const results = searchCatalogue('Ghee Roast Masala Dosa');
    const restMatch = results.restaurants[0];
    const dishMatch = results.dishes.find((d) => d.item.isAvailable && !d.item.customizationAvailable)!;

    const { getByTestId, getByText } = await render(
      <>
        <RestaurantSearchCard match={restMatch} query="Dosa" onPress={jest.fn()} />
        <DishSearchCard
          match={dishMatch}
          query="Dosa"
          onPressDish={jest.fn()}
          onPressRestaurant={jest.fn()}
        />
      </>,
    );

    await fireEvent.press(getByTestId(`search-fav-${restMatch.restaurant.id}`));
    expect(useFavoritesStore.getState().isFavorite(restMatch.restaurant.id)).toBe(true);

    await fireEvent.press(getByText('ADD'));
    expect(useCartStore.getState().getItemQuantity(dishMatch.item.id)).toBe(1);
  });

  it('does not render ADD button for unavailable dishes', async () => {
    const allDishes = searchCatalogue('a').dishes;
    const unavailable = allDishes.find((d) => !d.item.isAvailable)!;

    const { queryByText, getAllByText } = await render(
      <DishSearchCard
        match={unavailable}
        query=""
        onPressDish={jest.fn()}
        onPressRestaurant={jest.fn()}
      />,
    );

    expect(queryByText('ADD')).toBeNull();
    expect(getAllByText(/UNAVAILABLE|SOLD OUT/).length).toBeGreaterThan(0);
  });

  it('switches SearchResultTabs, selects SortBottomSheet option, and handles SearchEmptyState', async () => {
    const onTab = jest.fn();
    const onSort = jest.fn();
    const onCorrection = jest.fn();

    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <SearchResultTabs
          activeTab="restaurants"
          restaurantCount={12}
          dishCount={34}
          onSelectTab={onTab}
        />
        <SortBottomSheet
          visible
          activeTab="restaurants"
          restaurantSort="relevance"
          dishSort="relevance"
          onClose={jest.fn()}
          onSelectRestaurantSort={onSort}
          onSelectDishSort={jest.fn()}
        />
        <SearchEmptyState
          query="Biriyani"
          suggestedCorrection="biryani"
          hasActiveFilters={false}
          onApplyCorrection={onCorrection}
        />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByText('Dishes (34)'));
    expect(onTab).toHaveBeenCalledWith('dishes');

    await fireEvent.press(getByText('Delivery Time'));
    expect(onSort).toHaveBeenCalledWith('delivery_time');

    await fireEvent.press(getByText('Did you mean "biryani"?'));
    expect(onCorrection).toHaveBeenCalledWith('biryani');

    // Verify router mock is wired cleanly
    expect(router.push).toBeDefined();
  }, 15000);
});
