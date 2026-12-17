import { fireEvent, render } from '@testing-library/react-native';
import * as Location from 'expo-location';
import React from 'react';

import {
  DARK_GOOGLE_MAP_STYLE,
  DeliveryTrackingMap,
  GeographicTrackingMap,
  LocationPickerMap,
  TrackingBottomSheet,
} from '@/components';
import {
  buildGeographicTrackingViewModel,
  calculateCartBill,
  demoRepository,
  demoTrackingService,
  fetchDeviceCurrentLocation,
  getGoogleMapsConfigStatus,
  isValidGeoCoordinate,
  reverseGeocodeCoordinate,
  searchRealAddresses,
} from '@/services';
import { useProfileStore } from '@/stores';
import { systemSchedulingClock } from '@/utils';

jest.mock('@/components/maps/GeographicMapView', () => {
  const React = require('react');
  const { View, Text, Pressable } = require('react-native');
  const MockMap = ({
    testID,
    markers = [],
    polylines = [],
    onRetry,
  }: {
    testID?: string;
    markers?: Array<{ id: string }>;
    polylines?: Array<{ id: string }>;
    onRetry?: () => void;
  }) => (
    <View testID={testID ?? 'geographic-map-view'}>
      <Text testID="mock-marker-count">{markers.length}</Text>
      <Text testID="mock-polyline-count">{polylines.length}</Text>
      {onRetry ? (
        <Pressable testID="google-map-retry" onPress={onRetry}>
          <Text>Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
  return {
    GeographicMapView: MockMap,
    GoogleMapView: MockMap,
  };
});

describe('Phase 17A.2: Real Google Maps, GPS & Geographic Tracking', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY;
    delete process.env.EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY;
    delete process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
    delete process.env.EXPO_PUBLIC_ZESTFLOW_BACKEND_URL;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('detects missing credentials vs configured platform Google Maps key', () => {
    const unconfigured = getGoogleMapsConfigStatus();
    expect(unconfigured.mapsApiKeyConfigured).toBe(false);
    expect(unconfigured.activeMode).toBe('offline_schematic_demo');

    const configured = getGoogleMapsConfigStatus(false, {
      androidKey: 'test-android-key-placeholder',
      webKey: 'test-web-key-placeholder',
    });
    expect(configured.mapsApiKeyConfigured).toBe(true);
    expect(configured.activeMode).toBe('google_maps_live');
  });

  it('validates coordinates and never fabricates search or reverse-geocoding results', async () => {
    expect(isValidGeoCoordinate({ latitude: 12.9716, longitude: 77.5946 })).toBe(true);
    expect(isValidGeoCoordinate({ latitude: 95, longitude: 77.5 })).toBe(false);
    expect(isValidGeoCoordinate({ latitude: Number.NaN, longitude: 77.5 })).toBe(false);

    const searchRes = await searchRealAddresses('Hostel Gate', 'session-1');
    expect(searchRes.provider).toBe('unavailable');
    expect(searchRes.results).toEqual([]);

    const geoRes = await reverseGeocodeCoordinate({ latitude: 12.9716, longitude: 77.5946 });
    expect(geoRes.status).toBe('unavailable');
  });

  it('handles device GPS permission granted with accuracy and permission denial', async () => {
    jest.spyOn(Location, 'hasServicesEnabledAsync').mockResolvedValueOnce(true);
    jest.spyOn(Location, 'getForegroundPermissionsAsync').mockResolvedValueOnce({
      status: Location.PermissionStatus.GRANTED,
      canAskAgain: true,
      granted: true,
      expires: 'never',
    });
    jest.spyOn(Location, 'getCurrentPositionAsync').mockResolvedValueOnce({
      coords: {
        latitude: 12.971612,
        longitude: 77.594612,
        altitude: null,
        accuracy: 14.4,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
    });

    const ok = await fetchDeviceCurrentLocation();
    expect(ok.status).toBe('granted');
    expect(ok.accuracyMeters).toBe(14);
    expect(ok.location?.latitude).toBe(12.971612);

    jest.spyOn(Location, 'hasServicesEnabledAsync').mockResolvedValueOnce(false);
    const disabled = await fetchDeviceCurrentLocation();
    expect(disabled.status).toBe('services_disabled');
  });

  it('renders LocationPickerMap and triggers current GPS callback', async () => {
    const onCenter = jest.fn();
    const onGps = jest.fn();
    const { getAllByTestId, getByTestId } = await render(
      <LocationPickerMap
        center={{ latitude: 12.9716, longitude: 77.5946 }}
        onCenterChangeComplete={onCenter}
        onUseCurrentLocation={onGps}
      />,
    );

    expect(getByTestId('location-picker-map')).toBeTruthy();
    fireEvent.press(getByTestId('picker-current-location-btn'));
    expect(onGps).toHaveBeenCalledTimes(1);
  });

  it('switches GeographicTrackingMap to DeliveryTrackingMap when key is configured and supports Dark Mode + 3-state sheet', async () => {
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY = 'test-android-key-placeholder';
    useProfileStore.getState().setAppearanceMode('dark');

    const rest = demoRepository.getRestaurants()[0];
    const loc = demoRepository.getCampusLocations()[0];
    const nowIso = new Date().toISOString();
    const order = {
      id: 'ZF-TEST-17A2',
      submissionAttemptId: 'att-17a2',
      restaurantId: rest.id,
      restaurantName: rest.name,
      items: [],
      appliedCoupon: null,
      bill: calculateCartBill([], null, rest.id),
      deliveryLocation: loc,
      deliveryPreference: {
        mode: 'standard' as const,
        leaveAtDoor: false,
        avoidCalling: false,
        campusLocationId: loc.id,
      },
      paymentMethod: {
        id: 'demo-upi',
        type: 'demo_upi' as const,
        title: 'Demo UPI',
        subtitle: 'Simulated',
        iconName: 'qr-code-outline',
        isSimulated: true as const,
      },
      paymentStatus: 'SUCCESS' as const,
      status: 'OUT_FOR_DELIVERY' as const,
      placedAtIso: nowIso,
      estimatedEtaMinutes: 20,
      orderSource: 'zestflow_mobile_prototype' as const,
      isDemoData: true as const,
    };

    const snapshot = demoTrackingService.getTrackingSnapshot(order, systemSchedulingClock);
    const baseVm = buildGeographicTrackingViewModel(order, snapshot, rest);
    const vm = {
      ...baseVm,
      mapConfig: getGoogleMapsConfigStatus(false, {
        androidKey: 'test-android-key-placeholder',
        webKey: 'test-web-key-placeholder',
      }),
    };

    expect(DARK_GOOGLE_MAP_STYLE.length).toBeGreaterThan(0);

    const pickup = { latitude: 12.9716, longitude: 77.5946 };
    const dropoff = { latitude: 12.9762, longitude: 77.6012 };

    const { getAllByTestId, getByTestId } = await render(
      <>
        <GeographicTrackingMap
          viewModel={vm}
          snapshot={snapshot}
          restaurantName={order.restaurantName}
          destinationLabel={order.deliveryLocation.label}
          isRiderActive
        />
        <DeliveryTrackingMap
          viewModel={{
            ...vm,
            geoRoute: {
              routeId: 'route-17a2',
              provider: 'backend_routing_service',
              activeCoordinates: [pickup, dropoff],
              completedCoordinates: [pickup],
              stops: [
                {
                  id: 'pickup',
                  kind: 'restaurant_pickup',
                  label: order.restaurantName,
                  coordinate: pickup,
                  sequenceOrder: 0,
                  isCompleted: true,
                  isAnonymized: false,
                },
                {
                  id: 'dropoff',
                  kind: 'customer_destination',
                  label: order.deliveryLocation.label,
                  coordinate: dropoff,
                  sequenceOrder: 1,
                  isCompleted: false,
                  isAnonymized: false,
                },
              ],
              totalDistanceMeters: 1200,
              remainingDistanceMeters: 600,
              isSimulatedOnRoads: true,
            },
          }}
          routeProgress={0.5}
          restaurantName={order.restaurantName}
          destinationLabel={order.deliveryLocation.label}
          isRiderActive
        />
        <TrackingBottomSheet order={order} snapshot={snapshot} onOpenHelp={jest.fn()} />
      </>,
    );

    expect(getAllByTestId('delivery-tracking-google-map')).toHaveLength(2);
    expect(getByTestId('route-unavailable-notice')).toBeTruthy();

    expect(getByTestId('tracking-sheet-toggle').props.accessibilityLabel).toContain('expanded');
    await fireEvent.press(getByTestId('tracking-sheet-toggle'));
    expect(getByTestId('tracking-sheet-toggle').props.accessibilityLabel).toContain('collapsed');
    await fireEvent.press(getByTestId('tracking-sheet-toggle'));
    expect(getByTestId('tracking-sheet-toggle').props.accessibilityLabel).toContain('half');
    await fireEvent.press(getByTestId('tracking-sheet-toggle'));
    expect(getByTestId('tracking-sheet-toggle').props.accessibilityLabel).toContain('expanded');

    useProfileStore.getState().setAppearanceMode('light');
  });
});
