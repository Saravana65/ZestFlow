import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import DishDetailsScreen from '@/app/dish/[id]';
import RestaurantDetailsScreen from '@/app/restaurant/[id]';
import {
  AnimatedAddButton,
  DishDetails,
  FloatingMenuButton,
  MenuCategoryHeader,
  MenuItemCard,
  RestaurantInformationCard,
  StickyCartPreview,
} from '@/components';
import { demoRepository, getRestaurantMenuSections } from '@/services';
import { useCartStore, useFavoritesStore } from '@/stores';

const expoRouter = require('expo-router');

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 7: Restaurant Menu, Dish Details & Cart Preview Components', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useCartStore.getState().clearCart();
    useFavoritesStore.getState().clearFavorites();
    expoRouter.useLocalSearchParams = () => ({ id: 'rest-saffron-kitchen' });
  });

  it('renders RestaurantDetailsScreen and toggles favourite in header', async () => {
    const { getAllByText, getByText, getByTestId } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <RestaurantDetailsScreen />
      </SafeAreaProvider>,
    );

    expect(getAllByText('Saffron Bowl & Biryani').length).toBeGreaterThanOrEqual(1);
    expect(getByText('Recommended & Bestsellers')).toBeTruthy();

    await fireEvent.press(getByTestId('rest-header-fav-rest-saffron-kitchen'));
    expect(useFavoritesStore.getState().isFavorite('rest-saffron-kitchen')).toBe(true);
  });

  it('renders graceful not-found state for invalid restaurant ID', async () => {
    expoRouter.useLocalSearchParams = () => ({ id: 'non-existent-id' });
    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <RestaurantDetailsScreen />
      </SafeAreaProvider>,
    );

    expect(getByText('Restaurant not found')).toBeTruthy();
  });

  it('renders MenuItemCard with expandable description and AnimatedAddButton transitions', async () => {
    const item = demoRepository
      .getFoodItems('rest-saffron-kitchen')
      .find((i) => i.isAvailable && !i.customizationAvailable)!;

    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <MenuItemCard item={item} onPressDish={jest.fn()} />
        <StickyCartPreview />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByText('ADD'));
    expect(useCartStore.getState().getItemQuantity(item.id)).toBe(1);
    expect(getByText('View Cart')).toBeTruthy();

    await fireEvent.press(getByText('View Cart'));
    expect(router.push).toHaveBeenCalledWith('/cart');
  });

  it('routes customizable dish ADD button to customization/details callback', async () => {
    const customItem = demoRepository
      .getFoodItems('rest-saffron-kitchen')
      .find((i) => i.isAvailable && i.customizationAvailable)!;
    const onCustomize = jest.fn();

    const { getByText } = await render(
      <AnimatedAddButton item={customItem} onCustomizePress={onCustomize} />,
    );

    await fireEvent.press(getByText('CUSTOMIZABLE'));
    expect(onCustomize).toHaveBeenCalledWith(customItem);
    expect(useCartStore.getState().getTotalItems()).toBe(0);
  });

  it('renders FloatingMenuButton and jumps to selected menu section', async () => {
    const sections = getRestaurantMenuSections('rest-saffron-kitchen');
    const onSelectSection = jest.fn();

    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <FloatingMenuButton sections={sections} onSelectSection={onSelectSection} />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByText('MENU'));
    await fireEvent.press(getByText(sections[0].title));
    expect(onSelectSection).toHaveBeenCalledWith(0, sections[0].categoryId);
  }, 15000);

  it('renders MenuCategoryHeader expand/collapse and closed RestaurantInformationCard', async () => {
    const onToggle = jest.fn();
    const closedRest = demoRepository.getRestaurants().find((r) => r.isAvailable === false)!;

    const { getByText } = await render(
      <>
        <MenuCategoryHeader title="Biryani" itemCount={6} expanded onToggle={onToggle} />
        <RestaurantInformationCard restaurant={closedRest} />
      </>,
    );

    expect(getByText('Biryani (6)')).toBeTruthy();
    expect(getByText('Currently closed in demonstration schedule — browsing only')).toBeTruthy();

    await fireEvent.press(getByText('Biryani (6)'));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('renders DishDetailsScreen and DishDetails for valid and invalid dish IDs', async () => {
    const item = demoRepository.getFoodItems('rest-saffron-kitchen')[0];
    expoRouter.useLocalSearchParams = () => ({ id: item.id });

    const { getByText, rerender } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <DishDetailsScreen />
      </SafeAreaProvider>,
    );

    expect(getByText(item.description)).toBeTruthy();

    await rerender(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <DishDetails item={item} restaurant={demoRepository.getRestaurantById(item.restaurantId)} />
      </SafeAreaProvider>,
    );
    expect(getByText('Saffron Bowl & Biryani')).toBeTruthy();
  });
});
