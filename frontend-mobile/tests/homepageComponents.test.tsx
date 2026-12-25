import { act, fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import HomeScreen from '@/app/(tabs)/home';
import {
  AnimatedSearchBar,
  DeliveryHeader,
  FoodCategorySection,
  FoodImage,
  PopularDishCard,
  PromotionCarousel,
  RestaurantCard,
  RestaurantSection,
} from '@/components';
import { demoRepository } from '@/services';
import { useCartStore, useFavoritesStore, useLocationStore } from '@/stores';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 3: Homepage & Food Discovery Components', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useCartStore.getState().clearCart();
    useFavoritesStore.getState().clearFavorites();
    useLocationStore.getState().resetLocationState();
  });

  it('renders DeliveryHeader with selected location and navigates to location & profile', async () => {
    const campusLoc = demoRepository.getCampusLocations()[1];
    useLocationStore.getState().confirmLocation(campusLoc);

    const { getByText, getByLabelText } = await render(<DeliveryHeader />);

    expect(getByText(campusLoc.label)).toBeTruthy();
    await fireEvent.press(getByLabelText(`Delivery location: ${campusLoc.label}. Tap to change`));
    expect(router.push).toHaveBeenCalledWith('/location');

    await fireEvent.press(getByLabelText('Open Profile'));
    expect(router.push).toHaveBeenCalledWith('/(tabs)/profile');
  });

  it('rotates placeholders in AnimatedSearchBar and navigates to /search', async () => {
    jest.useFakeTimers();
    const onPress = jest.fn();
    const { getByText } = await render(
      <AnimatedSearchBar
        suggestions={["Search for 'Biryani'", "Search for 'Pizza'"]}
        isActive
        onPress={onPress}
      />,
    );

    expect(getByText("Search for 'Biryani'")).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(2700);
    });
    expect(getByText("Search for 'Pizza'")).toBeTruthy();

    await fireEvent.press(getByText("Search for 'Pizza'"));
    expect(onPress).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('renders PromotionCarousel, FoodCategorySection, and empty category fallback', async () => {
    const promotions = demoRepository.getPromotions();
    const categories = demoRepository.getDiscoveryCategories();

    const { getByText, rerender } = await render(
      <>
        <PromotionCarousel promotions={promotions} isActive={false} />
        <FoodCategorySection categories={categories} />
      </>,
    );

    expect(getByText(promotions[0].title)).toBeTruthy();
    expect(getByText(categories[0].name)).toBeTruthy();

    await rerender(<FoodCategorySection categories={[]} />);
    expect(getByText('No food categories available in demonstration dataset.')).toBeTruthy();
  });

  it('toggles restaurant favourite state and adds popular dishes to cart', async () => {
    const restaurant = demoRepository.getRestaurants()[0];
    const dish = demoRepository.getPopularDishes()[0];
    const onCardPress = jest.fn();

    const { getByTestId, getByText } = await render(
      <>
        <RestaurantCard restaurant={restaurant} onPress={onCardPress} />
        <PopularDishCard item={dish} />
      </>,
    );

    await fireEvent.press(getByTestId(`favorite-${restaurant.id}`));
    expect(useFavoritesStore.getState().isFavorite(restaurant.id)).toBe(true);

    await fireEvent.press(getByText('ADD'));
    expect(useCartStore.getState().getItemQuantity(dish.id)).toBe(1);
  });

  it('renders empty state in RestaurantSection and handles FoodImage empty URI fallback', async () => {
    const { getByText, getByLabelText } = await render(
      <>
        <RestaurantSection
          title="Late Night"
          restaurants={[]}
          onRestaurantPress={jest.fn()}
          emptyMessage="No late-night kitchens open."
        />
        <FoodImage uri="" accessibilityLabel="Fallback Dish" />
      </>,
    );

    expect(getByText('No late-night kitchens open.')).toBeTruthy();
    expect(getByLabelText('Fallback Dish')).toBeTruthy();
  });

  it('renders the full HomeScreen inside SafeAreaProvider', async () => {
    const campusLoc = demoRepository.getCampusLocations()[0];
    useLocationStore.getState().confirmLocation(campusLoc);

    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <HomeScreen />
      </SafeAreaProvider>,
    );

    expect(getByText(campusLoc.label)).toBeTruthy();
    expect(getByText("What's on your mind?")).toBeTruthy();
    expect(getByText('Top Restaurants Near You')).toBeTruthy();
    expect(getByText('Popular Dishes Around Campus')).toBeTruthy();
  });
});
