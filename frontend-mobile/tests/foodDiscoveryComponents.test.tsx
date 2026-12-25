import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import FoodDiscoveryScreen from '@/app/(tabs)/food';
import {
  FoodCollectionCard,
  RestaurantFilterBar,
  RestaurantFilterSheet,
  RestaurantResultsList,
  StudentMealCollectionSection,
} from '@/components';
import { DEFAULT_RESTAURANT_FILTERS, demoRepository, sortRestaurants } from '@/services';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Phase 4: Food Discovery UI Components & Screen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders FoodDiscoveryScreen with categories, collections, and restaurants', async () => {
    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <FoodDiscoveryScreen />
      </SafeAreaProvider>,
    );

    expect(getByText('Explore by Category')).toBeTruthy();
    expect(getByText('Curated Collections')).toBeTruthy();
    expect(getByText('Student Meal Collections')).toBeTruthy();
    expect(getByText('All Restaurants (105)')).toBeTruthy();
  });

  it('toggles quick filter chips and resets filters in RestaurantFilterBar', async () => {
    const onChange = jest.fn();
    const onReset = jest.fn();
    const onOpenSheet = jest.fn();

    const { getByText } = await render(
      <RestaurantFilterBar
        filters={{ ...DEFAULT_RESTAURANT_FILTERS, pureVegOnly: true }}
        sortBy="relevance"
        onOpenSheet={onOpenSheet}
        onChangeFilters={onChange}
        onResetFilters={onReset}
      />,
    );

    await fireEvent.press(getByText('Ratings 4.0+'));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ pureVegOnly: true, minRating: 4.0 }),
    );

    await fireEvent.press(getByText('Clear'));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('applies filter & sort selections in RestaurantFilterSheet', async () => {
    const onApply = jest.fn();
    const onClose = jest.fn();

    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <RestaurantFilterSheet
          visible
          filters={DEFAULT_RESTAURANT_FILTERS}
          sortBy="relevance"
          onClose={onClose}
          onApply={onApply}
        />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByText('Rating'));
    await fireEvent.press(getByText('Pure Veg Only'));
    await fireEvent.press(getByText('Apply (1)'));

    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({ pureVegOnly: true }),
      'rating',
    );
    expect(onClose).toHaveBeenCalledTimes(1);
  }, 15000);

  it('navigates when pressing FoodCollectionCard and StudentMealCollectionSection', async () => {
    const col = demoRepository.getRestaurantCollections()[0];
    const studentCols = demoRepository.getStudentMealCollections();
    const dishes = demoRepository.getPopularDishes();
    const onColPress = jest.fn();
    const onStudentPress = jest.fn();

    const { getByText } = await render(
      <>
        <FoodCollectionCard collection={col} restaurantCount={3} onPress={onColPress} />
        <StudentMealCollectionSection
          collections={studentCols}
          dishes={dishes}
          onSelectCollection={onStudentPress}
        />
      </>,
    );

    await fireEvent.press(getByText(col.title));
    expect(onColPress).toHaveBeenCalledWith(col);

    await fireEvent.press(getByText('Meals Under ₹99'));
    expect(onStudentPress).toHaveBeenCalledWith(studentCols[0]);
  });

  it('renders empty state and Clear Filters action in RestaurantResultsList', async () => {
    const onClear = jest.fn();
    const { getByText } = await render(
      <RestaurantResultsList
        restaurants={[]}
        onRestaurantPress={jest.fn()}
        onClearFilters={onClear}
      />,
    );

    expect(getByText('No matching restaurants')).toBeTruthy();
    await fireEvent.press(getByText('Clear Filters'));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('navigates to restaurant details when a card is pressed in FoodDiscoveryScreen', async () => {
    const firstRestaurant = sortRestaurants(demoRepository.getRestaurants(), 'relevance')[0];
    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <FoodDiscoveryScreen />
      </SafeAreaProvider>,
    );

    await fireEvent.press(getByText(firstRestaurant.name));
    expect(router.push).toHaveBeenCalledWith(`/restaurant/${firstRestaurant.id}`);
  });
});
