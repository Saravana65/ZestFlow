import { act, fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import {
  CampaignCountdown,
  CurvedServiceTabs,
  DeliveryBenefitBadge,
  DeliveryLoader,
  FeaturedRestaurantsCarousel,
  LocationPermissionBanner,
  PromotionalCampaignBanner,
  ReorderQuickMealsSection,
  VegModeToggle,
  formatRemainingTime,
} from '@/components';
import { ZestFlowEntryAnimation } from '@/components/splash';
import {
  demoRepository,
  filterRestaurantsByDiscoveryChip,
  getDeliveryBenefitInfo,
  getRestaurantStartingPrice,
} from '@/services';
import { useOrderStore } from '@/stores';

describe('ZestFlow 2 Reference-Based Redesign & Entry Experience', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    useOrderStore.getState().resetOrders();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('completes ZestFlowEntryAnimation lifecycle and invokes onAnimationComplete', async () => {
    const onDone = jest.fn();
    await render(<ZestFlowEntryAnimation readyToNavigate onAnimationComplete={onDone} />);
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(950);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('renders DeliveryLoader with clock ring, mascot, and honest indeterminate message', async () => {
    const { getByTestId, getByText } = await render(
      <DeliveryLoader message="Great food takes good timing" forceReducedMotion />,
    );
    expect(getByTestId('delivery-loader')).toBeTruthy();
    expect(getByTestId('animated-clock-ring')).toBeTruthy();
    expect(getByTestId('zestflow-mascot')).toBeTruthy();
    expect(getByText('Great food takes good timing')).toBeTruthy();
  });

  it('formats CampaignCountdown accurately (>=24h as d/h/m and <24h as HH:MM:SS) and hides when expired', async () => {
    expect(formatRemainingTime(3661000)).toBe('01:01:01');
    expect(formatRemainingTime((14 * 86400 + 10 * 3600 + 42 * 60) * 1000)).toBe('14d 10h 42m');
    expect(formatRemainingTime(0)).toBe('00:00:00');

    const pastIso = new Date(Date.now() - 5000).toISOString();
    const onExpire = jest.fn();
    const { queryByTestId } = await render(
      <CampaignCountdown expiresAtIso={pastIso} onExpire={onExpire} />,
    );
    expect(queryByTestId('campaign-countdown')).toBeNull();
    expect(onExpire).toHaveBeenCalled();
  });

  it('computes starting price from available catalogue items and validates Free Delivery badge', () => {
    const restaurants = demoRepository.getRestaurants();
    const target = restaurants[0];
    const items = demoRepository
      .getFoodItems(target.id)
      .filter((i) => i.isAvailable && i.availabilityStatus !== 'sold_out');
    const expectedMin = items.length > 0 ? Math.min(...items.map((i) => i.price)) : null;

    expect(getRestaurantStartingPrice(target.id)).toBe(expectedMin);

    const freeRest = {
      ...target,
      offer: target.offer
        ? { ...target.offer, discountType: 'free_delivery' as const }
        : {
            id: 'offer-free',
            code: 'FREEDEL',
            title: 'Free Delivery',
            subtitle: 'Demo free delivery',
            discountType: 'free_delivery' as const,
            discountValue: 35,
            minOrderAmount: 99,
            badgeText: 'FREE DELIVERY',
            isDemoData: true as const,
          },
    };
    expect(getDeliveryBenefitInfo(freeRest)?.kind).toBe('free_delivery');

    const paidPoolRest = {
      ...target,
      offer: undefined,
      branch: { ...target.branch, supportsCampusPool: true },
    };
    expect(getDeliveryBenefitInfo(paidPoolRest)?.kind).toBe('campus_savings');
  });

  it('filters restaurants accurately by Veg mode and Discovery chips', () => {
    const all = demoRepository.getRestaurants();
    const veg = filterRestaurantsByDiscoveryChip(all, 'all', true);
    expect(veg.every((r) => r.isVegOnly)).toBe(true);

    const quick = filterRestaurantsByDiscoveryChip(all, 'quick', false);
    expect(quick.every((r) => r.etaMinutesMax <= 25)).toBe(true);

    const offers = filterRestaurantsByDiscoveryChip(all, 'offers', false);
    expect(offers.every((r) => Boolean(r.offer))).toBe(true);
  });

  it('renders CurvedServiceTabs, VegModeToggle, PromotionalCampaignBanner, FeaturedRestaurantsCarousel, ReorderQuickMealsSection, and LocationPermissionBanner', async () => {
    const onTab = jest.fn();
    const onVeg = jest.fn();
    const all = demoRepository.getRestaurants().slice(0, 4);

    const { getByTestId, getAllByText } = await render(
      <>
        <CurvedServiceTabs activeTab="food" onSelectTab={onTab} />
        <VegModeToggle enabled={false} onToggle={onVeg} />
        <PromotionalCampaignBanner />
        <FeaturedRestaurantsCarousel restaurants={all} onRestaurantPress={jest.fn()} />
        <ReorderQuickMealsSection quickRestaurants={all} onRestaurantPress={jest.fn()} />
        <LocationPermissionBanner />
        <DeliveryBenefitBadge benefit={{ kind: 'free_delivery', label: 'FREE DELIVERY' }} />
      </>,
    );

    fireEvent.press(getByTestId('service-tab-campus_pool'));
    expect(onTab).toHaveBeenCalledWith('campus_pool');

    fireEvent.press(getByTestId('home-veg-toggle'));
    expect(onVeg).toHaveBeenCalledWith(true);

    expect(getByTestId('promotional-campaign-banner')).toBeTruthy();
    expect(getByTestId('featured-restaurants-carousel')).toBeTruthy();
    expect(getByTestId('reorder-quick-meals-section')).toBeTruthy();
    expect(getByTestId('location-permission-banner')).toBeTruthy();
    expect(getAllByText('FREE DELIVERY').length).toBeGreaterThanOrEqual(1);
  });
});
