import React from 'react';
import { render } from '@testing-library/react-native';
import { RestaurantCard } from '@/components/restaurant/RestaurantCard';
import { mapBackendRestaurantToMobile } from '@/services/repositories/catalogueMappings';
import { getDeliveryBenefitInfo } from '@/services/restaurantPricingHelper';
import { BackendRestaurantSummary } from '@/services/api/apiTypes';

const backendRestaurant: BackendRestaurantSummary = {
  restaurant_id: 'REST_CREAM',
  name: 'Cream Stone',
  cuisine_categories: ['Desserts'],
  image_url: 'https://example.com/food.jpg',
  coords: [17.508, 78.618],
  available: true,
  estimated_kpt_mins: 5,
  campus_zone_id: 'ZONE_SAINIKPURI_WEST',
  address: 'Keesara, Hyderabad',
  live_pulse_score: null,
  review_tags: [],
  is_demo_catalogue: true,
  starting_price_inr: 79,
  is_veg_only: true,
  available_menu_count: 3,
};

describe('Connected catalogue presentation', () => {
  it('uses the shared restaurant card with backend facts instead of demo prices or ratings', async () => {
    const restaurant = mapBackendRestaurantToMobile(backendRestaurant);
    const view = await render(<RestaurantCard restaurant={restaurant} />);
    expect(view.getByText(/ITEMS AT.*79/)).toBeTruthy();
    expect(view.getByText('PURE VEG')).toBeTruthy();
    expect(view.getByText('No recent rating')).toBeTruthy();
    expect(view.getByText(/Prep ~5 mins/)).toBeTruthy();
    expect(view.getByText('3 items')).toBeTruthy();
    expect(view.queryByText('4.3')).toBeNull();
    expect(view.queryByText(/for two/)).toBeNull();
    expect(getDeliveryBenefitInfo(restaurant)?.label).toBe('CAMPUS POOL');
  });

  it('does not invent missing starting prices or pure-veg status for older servers', async () => {
    const restaurant = mapBackendRestaurantToMobile({
      ...backendRestaurant, starting_price_inr: undefined, is_veg_only: undefined,
      available_menu_count: undefined,
    });
    const view = await render(<RestaurantCard restaurant={restaurant} />);
    expect(view.queryByText(/ITEMS AT/)).toBeNull();
    expect(view.queryByText('PURE VEG')).toBeNull();
    expect(view.getByText('View menu')).toBeTruthy();
  });
});
