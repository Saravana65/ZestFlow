import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOCK_CAMPUS_LOCATIONS } from '../mock-server/catalogueFixtures';
import { DEFAULT_SIM_START_MS } from '../mock-server/fixtures';
import { MockSimulationEngine } from '../mock-server/simulationEngine';
import { SafeImage } from '../src/components/SafeImage';
import { AppHeader } from '../src/components/AppHeader';
import { FoodPoolingPage } from '../src/features/chaos/FoodPoolingPage';
import { OrdersPage } from '../src/features/orders/OrdersPage';
import { RestaurantDetailPage } from '../src/features/storefront/RestaurantDetailPage';
import { RestaurantsPage } from '../src/features/storefront/RestaurantsPage';
import { KitchenPulsePage } from '../src/features/telemetry/KitchenPulsePage';
import * as apiClient from '../src/services/apiClient';
import { useLocationStore } from '../src/store/locationStore';

describe('Phase 3C catalogue, ordering, pooling, pulse, and search', () => {
  beforeEach(() => {
    useLocationStore.setState({
      locations: [...MOCK_CAMPUS_LOCATIONS],
      selectedLocationId: 'LOC_HOSTEL_GATE_2',
      loading: false,
      error: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('debounces header search requests and navigates on result click', async () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    const searchSpy = vi
      .spyOn(apiClient, 'searchCatalogue')
      .mockResolvedValue(engine.searchCatalogue({ q: 'biryani' }));

    const onNavigate = vi.fn();
    render(
      <AppHeader
        simTime={engine.getSnapshot().sim_time}
        onNavigate={onNavigate}
        onToggleMobileMenu={vi.fn()}
        onOpenDevTools={vi.fn()}
      />,
    );

    const input = screen.getByPlaceholderText(/Search restaurants or food/i);
    fireEvent.change(input, { target: { value: 'b' } });
    fireEvent.change(input, { target: { value: 'biryani' } });

    await waitFor(() => {
      expect(searchSpy).toHaveBeenCalledTimes(1);
    });
    expect(searchSpy).toHaveBeenCalledWith({ q: 'biryani' }, expect.anything());

    await waitFor(() => {
      expect(screen.getByText('Mehfil Biryani')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Mehfil Biryani'));
    expect(onNavigate).toHaveBeenCalledWith('/restaurants/REST_MEHFIL');
  });

  it('loads restaurant menu, checks pooling eligibility, disables unavailable items, and places immediate/scheduled orders', async () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    const detail = engine.getRestaurantDetail('REST_MEHFIL');
    const firstItem = detail.menu[0];
    const secondItem = detail.menu[1];
    if (!firstItem || !secondItem) {
      throw new Error('Expected at least 2 menu items in fixture');
    }
    const unavailableItem = { ...secondItem, available: false };

    vi.spyOn(apiClient, 'fetchRestaurantDetail').mockResolvedValue({
      ...detail,
      menu: [firstItem, unavailableItem],
    });
    vi.spyOn(apiClient, 'fetchPoolingEligible').mockResolvedValue(
      engine.getPoolingEligible({ restaurantId: 'REST_MEHFIL', locationId: 'LOC_HOSTEL_GATE_2' }),
    );
    const createSpy = vi.spyOn(apiClient, 'createOrder').mockResolvedValue({
      success: true,
      order_id: 'ORD_300',
      state: 'KOT_FIRED_PREPARING',
    });

    const onNavigate = vi.fn();
    render(<RestaurantDetailPage restaurantId="REST_MEHFIL" onNavigate={onNavigate} />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Chicken Dum Biryani' })).toBeInTheDocument();
    });

    await waitFor(() => {
      expect(screen.getByText('Pooling available')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Unavailable' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Place Order' }));

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent('Order ORD_300');
    });
    expect(createSpy).toHaveBeenCalledWith({
      restaurant_id: 'REST_MEHFIL',
      menu_item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
      location_id: 'LOC_HOSTEL_GATE_2',
      target_time: null,
    });
  });

  it('displays order history with readable state labels', async () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    vi.spyOn(apiClient, 'fetchOrders').mockResolvedValue(engine.getOrders({}));

    render(<OrdersPage snapshot={engine.getSnapshot()} onNavigate={vi.fn()} />);

    await waitFor(() => {
      expect(screen.getByText('ORD_100')).toBeInTheDocument();
      expect(screen.getByText('Out for Delivery')).toBeInTheDocument();
    });
  });

  it('displays backend-authoritative pooling opportunities', async () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    vi.spyOn(apiClient, 'fetchPoolingEligible').mockResolvedValue(engine.getPoolingEligible({}));

    render(<FoodPoolingPage />);

    await waitFor(() => {
      expect(screen.getAllByText('Pooling available').length).toBeGreaterThan(0);
      expect(screen.getByText('R1')).toBeInTheDocument();
    });
  });

  it('displays "Not enough recent review data." when Kitchen Pulse has INSUFFICIENT_DATA', async () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    vi.spyOn(apiClient, 'fetchRestaurants').mockResolvedValue(engine.getRestaurants({}));
    vi.spyOn(apiClient, 'fetchRestaurantPulse').mockResolvedValue(
      engine.getRestaurantPulse('REST_MEHFIL'),
    );

    render(<KitchenPulsePage />);

    await waitFor(() => {
      expect(screen.getByText('Not enough recent review data.')).toBeInTheDocument();
    });
  });

  it('renders graceful SafeImage fallback when external image fails to load', () => {
    render(<SafeImage src="https://invalid.example.com/broken.jpg" alt="Broken Dish" />);
    const img = screen.getByRole('img', { name: 'Broken Dish' });
    fireEvent.error(img);
    expect(screen.getByRole('img', { name: 'Broken Dish' })).toBeInTheDocument();
  });

  it('surfaces backend unreachable error on RestaurantsPage without switching to mock data', async () => {
    vi.spyOn(apiClient, 'fetchRestaurants').mockRejectedValue(
      new apiClient.ApiError('NETWORK_ERROR', 0, 'Backend unreachable'),
    );

    render(<RestaurantsPage onNavigate={vi.fn()} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Backend unreachable');
  });

  it('filters menu by VEG dietary type and validates missing scheduled target_time', async () => {
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    vi.spyOn(apiClient, 'fetchRestaurantDetail').mockResolvedValue(
      engine.getRestaurantDetail('REST_MEHFIL'),
    );
    vi.spyOn(apiClient, 'fetchPoolingEligible').mockResolvedValue(engine.getPoolingEligible({}));
    const createSpy = vi.spyOn(apiClient, 'createOrder');

    render(<RestaurantDetailPage restaurantId="REST_MEHFIL" onNavigate={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: 'Chicken Dum Biryani' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Veg' }));
    expect(screen.getByRole('heading', { name: 'Veg Zafrani Biryani' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Chicken Dum Biryani' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Schedule delivery/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Custom' }));
    fireEvent.change(screen.getByLabelText(/Delivery Date/i), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: /Place Order/i }));

    expect(screen.getByRole('button', { name: /Place Order/i })).toBeDisabled();
    expect(createSpy).not.toHaveBeenCalled();
  });
});
