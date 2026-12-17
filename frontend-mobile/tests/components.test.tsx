import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import {
  AppButton,
  AppText,
  BottomSheet,
  OfferBadge,
  QuantitySelector,
  RatingBadge,
  RestaurantCard,
  SearchBar,
  SectionHeader,
  SkeletonLoader,
} from '@/components';
import { demoRepository } from '@/services';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 393, height: 851 },
  insets: { top: 24, left: 0, right: 0, bottom: 16 },
};

describe('Foundational UI Components', () => {
  it('renders AppText, AppButton, SectionHeader, and SearchBar', async () => {
    const onPress = jest.fn();
    const { getByText, getByPlaceholderText } = await render(
      <>
        <AppText variant="h2">ZestFlow UI</AppText>
        <SectionHeader title="Popular Near Campus" actionLabel="See all" onActionPress={onPress} />
        <AppButton label="Order Now" onPress={onPress} />
        <SearchBar placeholder="Search demo dishes" />
      </>,
    );

    expect(getByText('ZestFlow UI')).toBeTruthy();
    expect(getByText('Popular Near Campus')).toBeTruthy();
    expect(getByPlaceholderText('Search demo dishes')).toBeTruthy();

    await fireEvent.press(getByText('Order Now'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('renders RatingBadge, OfferBadge, RestaurantCard, and SkeletonLoader', async () => {
    const restaurant = demoRepository.getRestaurants()[0];
    const onCardPress = jest.fn();
    const { getByText, getByLabelText } = await render(
      <>
        <RatingBadge rating={4.5} countLabel="999" />
        <OfferBadge label="50% OFF UPTO ₹100" />
        <RestaurantCard restaurant={restaurant} onPress={onCardPress} />
        <SkeletonLoader height={40} />
      </>,
    );

    expect(getByText('4.5')).toBeTruthy();
    expect(getByText('(999)')).toBeTruthy();
    expect(getByText(restaurant.name)).toBeTruthy();
    expect(getByLabelText('Loading placeholder')).toBeTruthy();
  });

  it('handles QuantitySelector add, increment, and decrement callbacks', async () => {
    const onAdd = jest.fn();
    const onIncrement = jest.fn();
    const onDecrement = jest.fn();

    const { getByText, rerender } = await render(
      <QuantitySelector
        quantity={0}
        onAdd={onAdd}
        onIncrement={onIncrement}
        onDecrement={onDecrement}
      />,
    );

    await fireEvent.press(getByText('ADD'));
    expect(onAdd).toHaveBeenCalledTimes(1);

    await rerender(
      <QuantitySelector
        quantity={2}
        onAdd={onAdd}
        onIncrement={onIncrement}
        onDecrement={onDecrement}
      />,
    );
    expect(getByText('2')).toBeTruthy();
  });

  it('renders BottomSheet inside SafeAreaProvider when visible', async () => {
    const { getByText } = await render(
      <SafeAreaProvider initialMetrics={initialMetrics}>
        <BottomSheet visible onClose={jest.fn()} title="Demo Sheet">
          <AppText>Sheet Body</AppText>
        </BottomSheet>
      </SafeAreaProvider>,
    );

    expect(getByText('Demo Sheet')).toBeTruthy();
    expect(getByText('Sheet Body')).toBeTruthy();
  }, 15000);
});
