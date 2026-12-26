import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  buildMockCategories,
  MOCK_CAMPUS_LOCATIONS,
  MOCK_RESTAURANTS,
} from '../mock-server/catalogueFixtures';
import { DEFAULT_SIM_START_MS } from '../mock-server/fixtures';
import { MockSimulationEngine } from '../mock-server/simulationEngine';
import { App } from '../src/app/App';
import { MobileBottomNav } from '../src/components/MobileBottomNav';
import * as apiClient from '../src/services/apiClient';
import * as commerceApi from '../src/services/commerceApi';
import { simulationSocket } from '../src/services/simulationSocket';
import { useLocationStore } from '../src/store/locationStore';
import { useSimulationStore } from '../src/store/simulationStore';

vi.mock('../src/services/simulationSocket', () => ({
  simulationSocket: {
    connect: vi.fn(),
    disconnect: vi.fn(),
    sendReset: vi.fn(() => true),
  },
}));

describe('App Phase 3C storefront and Simulation Lab navigation', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/');
    useSimulationStore.getState().reset();
    useLocationStore.setState({
      locations: [],
      selectedLocationId: '',
      loading: false,
      error: null,
    });

    vi.spyOn(apiClient, 'fetchLocations').mockResolvedValue({
      locations: [...MOCK_CAMPUS_LOCATIONS],
      total: MOCK_CAMPUS_LOCATIONS.length,
    });
    vi.spyOn(apiClient, 'fetchCategories').mockResolvedValue({
      categories: buildMockCategories(),
      total: buildMockCategories().length,
    });
    vi.spyOn(apiClient, 'fetchRestaurants').mockResolvedValue({
      restaurants: [...MOCK_RESTAURANTS],
      total: MOCK_RESTAURANTS.length,
    });
    vi.spyOn(commerceApi, 'fetchCommerceRestaurants').mockResolvedValue({
      restaurants: MOCK_RESTAURANTS.map((r) => ({
        restaurant_id: r.restaurant_id,
        name: r.name,
        cuisine_categories: r.cuisine_categories,
        image_url: r.image_url,
        coords: r.coords,
        campus_zone_id: 'ZONE_MAIN',
        address: 'Campus Food Court',
        estimated_kpt_mins: r.estimated_kpt_mins,
        estimated_delivery_mins: r.estimated_kpt_mins + 8,
        delivery_distance_km: 1.4,
        operating_hours: '08:00 - 23:00',
        price_for_two_paise: 35000,
        price_for_two_inr: 350,
        rating_demo: 4.5,
        promo_badge: 'FLAT 15% OFF (DEMO)',
        is_veg_only: false,
        available: r.available,
        is_demo_catalogue: true,
      })),
      total: MOCK_RESTAURANTS.length,
    });
    vi.spyOn(commerceApi, 'fetchCommerceCategories').mockResolvedValue({
      categories: buildMockCategories().map((c) => ({ name: c.name, item_count: c.item_count })),
    });
  });

  it('renders DoorDash-inspired shell, preserves WebSocket continuity during navigation, and loads Simulation Lab', async () => {
    const connectSpy = vi.spyOn(simulationSocket, 'connect');
    const engine = new MockSimulationEngine({ clock: () => DEFAULT_SIM_START_MS });
    const snapshot = engine.getSnapshot();
    useSimulationStore.getState().setConnectionStatus('connected');
    useSimulationStore.getState().setSnapshot(snapshot);

    render(<App />);

    expect(screen.getByText('ZestFlow')).toBeInTheDocument();
    expect(screen.queryByText(/Logistics Intelligence/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/WS:/i)).not.toBeInTheDocument();

    await waitFor(
      () => {
        expect(screen.getByText('Discover campus dining')).toBeInTheDocument();
        expect(screen.getByText('Mehfil Biryani')).toBeInTheDocument();
      },
      { timeout: 5000 },
    );

    // Navigate to Simulation Lab — WebSocket connect should still only be called once
    fireEvent.click(screen.getByRole('button', { name: 'Simulation Lab' }));

    expect(
      await screen.findByRole('heading', { name: 'Order Management' }, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Routing Intelligence' })).toBeInTheDocument();
    expect(connectSpy).toHaveBeenCalledTimes(1);
  }, 15000);

  it('shows subtle interruption notice only when live data is interrupted', async () => {
    useSimulationStore.getState().setConnectionStatus('connected');
    useSimulationStore.getState().setStale(true);

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        /Live updates are temporarily interrupted/i,
      );
    });
  });

  it('opens Developer Tools drawer from the compact Dev header button', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Open Developer Tools' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Open Developer Tools' }));

    expect(screen.getByRole('dialog', { name: 'Developer Tools' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /WS RESET/i })).toBeInTheDocument();
  });

  it('renders MobileBottomNav with More menu and navigates to secondary routes', () => {
    const onNavigate = vi.fn();
    render(<MobileBottomNav currentRoute={{ name: 'home' }} onNavigate={onNavigate} />);

    expect(screen.getByRole('button', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(screen.getByRole('button', { name: 'More navigation' }));

    const schedItem = screen.getByRole('menuitem', { name: 'Scheduled Orders' });
    expect(schedItem).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Food Pooling' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Kitchen Pulse' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Simulation Lab' })).toBeInTheDocument();

    fireEvent.click(schedItem);
    expect(onNavigate).toHaveBeenCalledWith('/scheduled');
  });
});
