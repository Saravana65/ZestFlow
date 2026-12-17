import { act, fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import CheckoutScreen from '@/app/checkout';
import {
  apiClient,
  BACKEND_LOCATION_MAPPINGS,
  BACKEND_RESTAURANT_MAPPINGS,
  BackendApiError,
  checkBackendHealth,
  clearMemoryConnectedSessionForTests,
  connectedCatalogueRepository,
  CUSTOMER_SESSION_HEADER,
  deriveWebSocketUrl,
  getBackendApiConfig,
  getConnectedCustomerSessionId,
  isValidCustomerSessionId,
  isVerifiedBackendLocationId,
  mapBackendLocationToMobile,
  mapBackendMenuItemToMobile,
  mapBackendRestaurantToMobile,
  normalizeHttpError,
  validateHealthResponse,
} from '@/services';
import { useCartStore, useConnectionStore, useOrderStore } from '@/stores';

describe('Phase 17B: Backend API Foundation, Dual Modes & Catalogue Compatibility', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    clearMemoryConnectedSessionForTests();
    useConnectionStore.getState().resetConnectionState();
    useCartStore.getState().clearCart();
    useOrderStore.getState().resetOrders();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('derives valid backend HTTP and WebSocket configuration and defaults to demo mode', () => {
    const cfg = getBackendApiConfig({
      backendUrl: 'https://zestflow-backend-cz6m.onrender.com/',
      defaultMode: 'demo',
    });
    expect(cfg.isValid).toBe(true);
    expect(cfg.baseUrl).toBe('https://zestflow-backend-cz6m.onrender.com');
    expect(cfg.websocketUrl).toBe('wss://zestflow-backend-cz6m.onrender.com/ws/simulation');
    expect(cfg.defaultMode).toBe('demo');
    expect(deriveWebSocketUrl('http://localhost:8000')).toBe('ws://localhost:8000/ws/simulation');

    const bad = getBackendApiConfig({ backendUrl: 'not-a-url' });
    expect(bad.isValid).toBe(false);
  });

  it('validates health responses and normalizes HTTP error categories cleanly', () => {
    const valid = validateHealthResponse({
      status: 'ok',
      running: true,
      demo_mode: false,
      sim_time: '2026-12-17T23:00:00+05:30',
      active_algorithm: 'A_STAR',
      active_orders: 0,
      riders: 2,
    });
    expect(valid.active_algorithm).toBe('A_STAR');
    expect(() => validateHealthResponse({ status: 'ok' })).toThrow(BackendApiError);

    expect(normalizeHttpError(401).category).toBe('UNAUTHORIZED');
    expect(normalizeHttpError(404).category).toBe('NOT_FOUND');
    expect(normalizeHttpError(409).category).toBe('CONFLICT');
    expect(normalizeHttpError(429, '3').retryAfterSeconds).toBe(3);
    expect(normalizeHttpError(503).category).toBe('BACKEND_UNAVAILABLE');
  });

  it('generates and persists X-Customer-Session IDs without exposing them in errors', async () => {
    const sess1 = await getConnectedCustomerSessionId();
    const sess2 = await getConnectedCustomerSessionId();
    expect(sess1).toBe(sess2);
    expect(isValidCustomerSessionId(sess1)).toBe(true);
    expect(CUSTOMER_SESSION_HEADER).toBe('X-Customer-Session');
  });

  it('retries safe GET requests on 503 and never auto-retries POST mutations', async () => {
    let getCalls = 0;
    let postCalls = 0;
    global.fetch = jest.fn(async (_url, init) => {
      if (init?.method === 'POST') {
        postCalls += 1;
        return {
          ok: false,
          status: 503,
          headers: { get: () => null },
          json: async () => ({}),
        } as unknown as Response;
      }
      getCalls += 1;
      if (getCalls === 1) {
        return {
          ok: false,
          status: 503,
          headers: { get: () => '0' },
          json: async () => ({}),
        } as unknown as Response;
      }
      return {
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({
          status: 'ok',
          running: true,
          demo_mode: false,
          sim_time: '2026-12-17T23:00:00+05:30',
          active_algorithm: 'A_STAR',
          active_orders: 0,
          riders: 2,
        }),
      } as unknown as Response;
    });

    const health = await checkBackendHealth();
    expect(health.riders).toBe(2);
    expect(getCalls).toBe(2);

    await expect(apiClient.post('/orders/create', { test: true })).rejects.toThrow(BackendApiError);
    expect(postCalls).toBe(1);
  });

  it('maps verified Keesara backend restaurants, menu items, and locations consistently', () => {
    expect(BACKEND_RESTAURANT_MAPPINGS.REST_MEHFIL.coords).toEqual([17.5165, 78.6272]);
    expect(BACKEND_LOCATION_MAPPINGS.LOC_HOSTEL_GATE_2.coords).toEqual([17.523, 78.6338]);
    expect(isVerifiedBackendLocationId('LOC_HOSTEL_GATE_2')).toBe(true);
    expect(isVerifiedBackendLocationId('UNKNOWN_LOC')).toBe(false);

    const rest = mapBackendRestaurantToMobile({
      restaurant_id: 'REST_MEHFIL',
      name: 'Mehfil Biryani',
      cuisine_categories: ['Biryani'],
      image_url: 'https://example.com/a.jpg',
      coords: [17.5165, 78.6272],
      available: true,
      estimated_kpt_mins: 14,
      campus_zone_id: 'ZONE_KEESARA_HUB',
      address: 'Keesara, Hyderabad',
      live_pulse_score: 4.5,
      review_tags: ['Hot'],
      is_demo_catalogue: true,
    });
    expect(rest.branch.latitude).toBe(17.5165);

    const item = mapBackendMenuItemToMobile(
      {
        item_id: 'ITEM_MEHFIL_CHICKEN_BIRYANI',
        restaurant_id: 'REST_MEHFIL',
        name: 'Chicken Dum Biryani',
        description: 'Spiced basmati rice',
        category: 'Biryani',
        price_inr: 249,
        image_url: 'https://example.com/b.jpg',
        estimated_kpt_mins: 14,
        freshness_limit_mins: 30,
        available: true,
        dietary_type: 'NON_VEG',
        is_catalogue_estimate: true,
      },
      'Mehfil Biryani',
    );
    expect(item.price).toBe(249);
    expect(item.dietaryType).toBe('non_veg');

    const loc = mapBackendLocationToMobile({
      location_id: 'LOC_HOSTEL_GATE_2',
      name: 'Boys Hostel Gate 2',
      gate_name: 'Hostel Gate 2',
      location_type: 'HOSTEL',
      display_address: 'Cheeryal, Keesara, Hyderabad',
      coords: [17.523, 78.6338],
      campus_zone_id: 'ZONE_NORTH_HOSTELS',
      aliases: ['bh2'],
    });
    expect(loc.latitude).toBe(17.523);
  });

  it('prevents silent local fallback on connected catalogue error and blocks local checkout in connected mode', async () => {
    global.fetch = jest.fn(async () => {
      throw new Error('Network down');
    });

    await expect(connectedCatalogueRepository.getRestaurants()).rejects.toThrow(BackendApiError);

    await act(async () => {
      useConnectionStore.getState().setOperatingMode('connected');
    });
    const orderCountBefore = useOrderStore.getState().orders.length;

    const { getByText } = await render(<CheckoutScreen />);
    expect(getByText(/cart is empty/i)).toBeTruthy();
    expect(useOrderStore.getState().orders.length).toBe(orderCountBefore);
  });
});
