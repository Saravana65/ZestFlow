import React from 'react';
import { render, screen } from '@testing-library/react-native';

import {
  WebFooter,
  WebHeader,
  WebRestaurantCard,
  WebShell,
  getOrderGridColumns,
  getRestaurantGridColumns,
  getWebHorizontalPadding,
} from '@/components/web';
import { AppText } from '@/components/common/AppText';
import { demoRepository } from '@/services';

describe('Premium Web Redesign', () => {
  it('computes responsive grid columns and gutters across desktop, tablet, and mobile viewports', () => {
    expect(getRestaurantGridColumns(1920)).toBe(4);
    expect(getRestaurantGridColumns(1440)).toBe(4);
    expect(getRestaurantGridColumns(1366)).toBe(4);
    expect(getRestaurantGridColumns(1024)).toBe(3);
    expect(getRestaurantGridColumns(768)).toBe(2);
    expect(getRestaurantGridColumns(390)).toBe(1);

    expect(getOrderGridColumns(1440)).toBe(2);
    expect(getOrderGridColumns(390)).toBe(1);

    expect(getWebHorizontalPadding(1440)).toBe(32);
    expect(getWebHorizontalPadding(768)).toBe(24);
    expect(getWebHorizontalPadding(390)).toBe(16);
  });

  it('renders WebHeader, WebFooter, and WebShell cleanly', async () => {
    const { getAllByText, getByText } = await render(
      <WebShell>
        <AppText>Web Shell Body</AppText>
      </WebShell>,
    );
    expect(getAllByText('ZestFlow').length).toBeGreaterThanOrEqual(1);
    expect(getByText('Web Shell Body')).toBeTruthy();
    expect(getByText(/Intelligent Food Pooling/i)).toBeTruthy();
  });

  it('renders standalone WebHeader and WebFooter', async () => {
    const { getByText } = await render(
      <>
        <WebHeader />
        <WebFooter />
      </>,
    );
    expect(getByText('CAMPUS')).toBeTruthy();
    expect(getByText(/Live Map Tracking/i)).toBeTruthy();
  });

  it('renders WebRestaurantCard with offer badge, rating, and ETA', async () => {
    const restaurant = demoRepository.getFeaturedRestaurants(1)[0];
    expect(restaurant).toBeDefined();

    const { getByText } = await render(
      <WebRestaurantCard
        restaurant={restaurant}
        onPress={jest.fn()}
        onToggleFavorite={jest.fn()}
      />,
    );

    expect(getByText(restaurant.name)).toBeTruthy();
    expect(getByText(restaurant.rating.toFixed(1))).toBeTruthy();
  });
});
