import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  createOrder,
  injectKitchenDelay,
  injectTraffic,
  spawnPoolOrder,
} from '../src/services/apiClient';

describe('apiClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('sends POST /orders/create and validates response without retrying', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ success: true, order_id: 'ORD_105', state: 'KOT_FIRED_PREPARING' }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    const res = await createOrder({
      restaurant: 'Mehfil Biryani',
      food_item: 'Chicken Dum Biryani',
      location: 'Hostel Gate 2',
      target_time: null,
    });

    expect(res.order_id).toBe('ORD_105');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('classifies HTTP 409 stale route conflicts as CONFLICT', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: 'Stale route_version' }), {
        status: 409,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      injectTraffic({
        rider_id: 'R1',
        route_version: 0,
        segment_index: 0,
        traffic_multiplier: 2.0,
      }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: 'CONFLICT',
      status: 409,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('handles network failures without retrying POST requests', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      injectKitchenDelay({ order_id: 'ORD_101', delay_minutes: 5 }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      code: 'NETWORK_ERROR',
      status: 0,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid response payloads with INVALID_RESPONSE', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ unexpected: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      spawnPoolOrder({
        restaurant: 'Mehfil',
        food_item: 'Biryani',
        location: 'Hostel Gate 2',
        target_time: null,
      }),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it('supports request cancellation via AbortSignal', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      createOrder(
        {
          restaurant: 'Mehfil Biryani',
          food_item: 'Chicken Dum Biryani',
          location: 'Hostel Gate 2',
          target_time: null,
        },
        { signal: controller.signal },
      ),
    ).rejects.toMatchObject({
      code: 'ABORTED',
    });
  });
});
