import { render, fireEvent } from '@testing-library/react-native';
import React from 'react';

import {
  CampusPoolingMapCard,
  GeographicTrackingMap,
  TimelyOrderingMapBanner,
  ZestFlowScooterMarker,
} from '@/components/tracking';
import { Order } from '@/models';
import {
  buildGeographicTrackingViewModel,
  calculateBearingDeg,
  calculateCartBill,
  createTrackingWebSocketClient,
  demoRepository,
  demoTrackingService,
  getGoogleMapsConfigStatus,
  interpolateCoordinateAlongRoute,
} from '@/services';
import { systemSchedulingClock } from '@/utils';

describe('Phase 17A.1 Extension: Geographic Tracking & Fallback Architecture', () => {
  it('reports offline schematic demo when Google Maps key is unconfigured and handles unavailable fallback', () => {
    const offline = getGoogleMapsConfigStatus(false);
    expect(offline.mapsApiKeyConfigured).toBe(false);
    expect(offline.activeMode).toBe('offline_schematic_demo');

    const unavailable = getGoogleMapsConfigStatus(true);
    expect(unavailable.activeMode).toBe('unavailable_fallback');
  });

  it('interpolates coordinates and calculates direction-aware bearing along route', () => {
    const coords = [
      { latitude: 17.44, longitude: 78.34 },
      { latitude: 17.45, longitude: 78.35 },
    ];
    const bearing = calculateBearingDeg(coords[0], coords[1]);
    expect(bearing).toBeGreaterThan(0);
    expect(bearing).toBeLessThan(90);

    const mid = interpolateCoordinateAlongRoute(coords, 0.5);
    expect(mid.coordinate?.latitude).toBeCloseTo(17.445, 5);
    expect(mid.coordinate?.longitude).toBeCloseTo(78.345, 5);
  });

  it('creates Phase 17G WebSocket client in offline demo mode without fabricating events', () => {
    const client = createTrackingWebSocketClient();
    const events: string[] = [];
    const unsub = client.subscribe((e) => events.push(e.type));
    client.connect('order-1');
    expect(client.getState()).toBe('disconnected_demo');
    expect(events).toContain('connection_state');
    unsub();
  });

  it('builds GeographicTrackingViewModel and renders GeographicTrackingMap, ScooterMarker, PoolingCard, and TimelyBanner', async () => {
    const rest = demoRepository.getRestaurants()[0];
    const loc = demoRepository.getCampusLocations()[0];
    const item = demoRepository.getFoodItems(rest.id)[0];
    const nowIso = new Date().toISOString();
    const cartLine = {
      id: 'line-1',
      restaurantId: rest.id,
      foodItem: item,
      quantity: 1,
      selections: [],
      canonicalCustomizationKey: 'default',
      baseUnitPrice: item.price,
      customizationAdjustment: 0,
      unitPrice: item.price,
      lineTotal: item.price,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
    const bill = calculateCartBill([cartLine], null, rest.id, {
      deliveryChargePaiseOverride: 1500,
    });
    const requestedIso = new Date(Date.now() + 3600000).toISOString();

    const order: Order = {
      id: 'ZF-DEMO-GEO-1',
      submissionAttemptId: 'attempt-geo-1',
      restaurantId: rest.id,
      restaurantName: rest.name,
      items: [
        {
          lineId: 'line-1',
          foodItemId: item.id,
          name: item.name,
          dietaryType: item.dietaryType,
          quantity: 1,
          baseUnitPrice: item.price,
          customizationAdjustment: 0,
          unitPrice: item.price,
          lineTotal: item.price,
          selections: [],
        },
      ],
      appliedCoupon: null,
      bill,
      deliveryLocation: loc,
      deliveryPreference: {
        mode: 'campus_pool',
        leaveAtDoor: false,
        avoidCalling: false,
        campusLocationId: loc.id,
      },
      deliveryMode: 'CAMPUS_POOL',
      deliveryTiming: 'SCHEDULED',
      requestedDeliveryIso: requestedIso,
      poolingSavingsPaise: 2000,
      paymentMethod: {
        id: 'upi-demo',
        type: 'demo_upi',
        title: 'Demo UPI (Simulated)',
        subtitle: 'Instant local simulation',
        iconName: 'qr-code-outline',
        isSimulated: true,
      },
      paymentStatus: 'SUCCESS',
      status: 'SCHEDULED_HOLD',
      placedAtIso: nowIso,
      estimatedArrivalWindow: {
        startIso: nowIso,
        endIso: requestedIso,
        label: '3:25 PM – 3:35 PM',
      },
      trackingScenarioId: 'scheduled_campus_pool',
      estimatedEtaMinutes: 25,
      orderSource: 'zestflow_mobile_prototype',
      isDemoData: true,
    };

    const snapshot = demoTrackingService.getTrackingSnapshot(order, systemSchedulingClock);
    const vm = buildGeographicTrackingViewModel(order, snapshot, rest);
    const onRetry = jest.fn();

    const { getByTestId, getByText } = await render(
      <>
        <GeographicTrackingMap
          viewModel={vm}
          snapshot={snapshot}
          restaurantName={order.restaurantName}
          destinationLabel={order.deliveryLocation.label}
          isRiderActive={false}
          onRetryConnection={onRetry}
        />
        <ZestFlowScooterMarker headingDeg={45} active={false} forceReducedMotion />
        <CampusPoolingMapCard order={order} snapshot={snapshot} />
        <TimelyOrderingMapBanner order={order} snapshot={snapshot} />
      </>,
    );

    expect(getByTestId('geographic-tracking-map')).toBeTruthy();
    expect(getByTestId('zestflow-scooter-marker')).toBeTruthy();
    expect(getByTestId('campus-pooling-map-card')).toBeTruthy();
    expect(getByTestId('timely-ordering-map-banner')).toBeTruthy();
    expect(getByText(/Identity & address protected/i)).toBeTruthy();

    fireEvent.press(getByTestId('map-retry-button'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
