import Constants from 'expo-constants';
import { Platform } from 'react-native';

import {
  GeoCoordinate,
  GeographicRouteGeometry,
  GeographicRouteStop,
  GeographicTrackingViewModel,
  GoogleMapsConfigStatus,
  Order,
  Restaurant,
  TrackingSnapshot,
} from '@/models';

/**
 * Returns free OpenFreeMap + OpenStreetMap configuration status.
 * Requires zero API keys and ₹0 monthly expenditure.
 */
export function getFreeMapConfigStatus(
  forceUnavailable = false,
): GoogleMapsConfigStatus {
  if (forceUnavailable) {
    return {
      mapsApiKeyConfigured: false,
      androidConfigured: false,
      webConfigured: false,
      activeMode: 'unavailable_fallback',
      statusMessage:
        'Map tiles are currently offline or unavailable. Showing last valid order status and schematic campus map.',
    };
  }

  return {
    mapsApiKeyConfigured: true,
    androidConfigured: true,
    webConfigured: true,
    activeMode: 'openfreemap_live',
    statusMessage: 'OpenFreeMap • OpenStreetMap live streets (₹0 free tier, no API key required).',
  };
}

export function getPlatformGoogleMapsApiKey(): string {
  const legacyKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ?? '';
  if (Platform.OS === 'web') {
    return process.env.EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY?.trim() || legacyKey;
  }
  return process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY?.trim() || legacyKey;
}

/**
 * Inspects whether platform-appropriate Google Maps credentials are configured.
 * Never fabricates live Google Maps availability in offline demonstration mode.
 */
export function getGoogleMapsConfigStatus(
  forceUnavailable = false,
  overrideKeys?: { androidKey?: string; webKey?: string },
): GoogleMapsConfigStatus {
  const extraGoogle = (Constants.expoConfig?.extra as {
    googleMaps?: { androidConfigured?: boolean; webConfigured?: boolean };
  } | undefined)?.googleMaps;

  const androidConfigured =
    Boolean(overrideKeys?.androidKey?.trim()) ||
    Boolean(process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY?.trim()) ||
    Boolean(process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim()) ||
    Boolean(extraGoogle?.androidConfigured);

  const webConfigured =
    Boolean(overrideKeys?.webKey?.trim()) ||
    Boolean(process.env.EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY?.trim()) ||
    Boolean(process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim()) ||
    Boolean(extraGoogle?.webConfigured);

  const platformConfigured = Platform.OS === 'web' ? webConfigured : androidConfigured;
  const hasKey = platformConfigured && !forceUnavailable;

  if (!hasKey) {
    const missingReason =
      Platform.OS === 'web'
        ? 'EXPO_PUBLIC_GOOGLE_MAPS_WEB_API_KEY is not configured.'
        : 'EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY is not configured.';
    return {
      mapsApiKeyConfigured: false,
      androidConfigured,
      webConfigured,
      activeMode: forceUnavailable ? 'unavailable_fallback' : 'offline_schematic_demo',
      statusMessage: forceUnavailable
        ? 'Google Maps or live routing is currently unavailable. Showing last valid order status and offline schematic map.'
        : `Offline Demo Mode: ${missingReason} Schematic campus map active.`,
    };
  }

  return {
    mapsApiKeyConfigured: true,
    androidConfigured,
    webConfigured,
    activeMode: 'google_maps_live',
    statusMessage: 'Google Maps configured (actual road geometry awaits approved routing provider / Phase 17G).',
  };
}

/**
 * Computes clockwise bearing in degrees (0 = North, 90 = East) between two coordinates.
 */
export function calculateBearingDeg(from: GeoCoordinate, to: GeoCoordinate): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;

  const lat1 = toRad(from.latitude);
  const lat2 = toRad(to.latitude);
  const dLon = toRad(to.longitude - from.longitude);

  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  const brng = toDeg(Math.atan2(y, x));
  return (brng + 360) % 360;
}

/**
 * Smoothly interpolates a coordinate and heading along a validated route polyline.
 */
export function interpolateCoordinateAlongRoute(
  coordinates: GeoCoordinate[],
  completionRatio: number,
): { coordinate: GeoCoordinate | null; headingDeg: number } {
  if (coordinates.length === 0) {
    return { coordinate: null, headingDeg: 0 };
  }
  if (coordinates.length === 1) {
    return { coordinate: coordinates[0], headingDeg: 0 };
  }

  const clamped = Math.max(0, Math.min(1, completionRatio));
  const scaled = clamped * (coordinates.length - 1);
  const idx = Math.min(Math.floor(scaled), coordinates.length - 2);
  const localT = scaled - idx;

  const a = coordinates[idx];
  const b = coordinates[idx + 1];

  return {
    coordinate: {
      latitude: a.latitude + (b.latitude - a.latitude) * localT,
      longitude: a.longitude + (b.longitude - a.longitude) * localT,
    },
    headingDeg: calculateBearingDeg(a, b),
  };
}

/**
 * Builds geographic tracking view model from local order + snapshot.
 * Protects unrelated pooled customer identities by anonymizing intermediate stops.
 */
export function buildGeographicTrackingViewModel(
  order: Order,
  snapshot: TrackingSnapshot,
  restaurant?: Restaurant,
  forceUnavailable = false,
  resolvedGeoRoute?: GeographicRouteGeometry | null,
): GeographicTrackingViewModel {
  const mapConfig = getFreeMapConfigStatus(forceUnavailable);
  const isScheduledPrePrep =
    order.deliveryTiming === 'SCHEDULED' && snapshot.status === 'SCHEDULED_HOLD';
  const shouldShowRiderMovement =
    snapshot.status === 'OUT_FOR_DELIVERY' && !isScheduledPrePrep;

  const restLat = restaurant?.branch.latitude ?? 12.9716;
  const restLng = restaurant?.branch.longitude ?? 77.5946;
  const destLat = order.deliveryLocation.latitude ?? 12.9762;
  const destLng = order.deliveryLocation.longitude ?? 77.6012;

  const stops: GeographicRouteStop[] = [
    {
      id: `stop-rest-${order.restaurantId}`,
      kind: 'restaurant_pickup',
      coordinate: { latitude: restLat, longitude: restLng },
      label: order.restaurantName,
      sequenceOrder: 1,
      isCompleted:
        snapshot.status === 'OUT_FOR_DELIVERY' || snapshot.status === 'DELIVERED',
    },
  ];

  if (order.deliveryMode === 'CAMPUS_POOL') {
    stops.push({
      id: `stop-pool-1-${order.id}`,
      kind: 'pooled_drop',
      coordinate: {
        latitude: (restLat + destLat) / 2,
        longitude: (restLng + destLng) / 2,
      },
      label: 'Pooled Campus Stop (Identity Protected)',
      sequenceOrder: 2,
      isCompleted: snapshot.status === 'DELIVERED',
      isAnonymized: true,
    });
  }

  stops.push({
    id: `stop-dest-${order.deliveryLocation.id}`,
    kind: 'customer_destination',
    coordinate: { latitude: destLat, longitude: destLng },
    label: order.deliveryLocation.label,
    sequenceOrder: order.deliveryMode === 'CAMPUS_POOL' ? 3 : 2,
    isCompleted: snapshot.status === 'DELIVERED',
  });

  const progressRatio =
    snapshot.routeProgress.totalDistanceMeters > 0
      ? 1 - snapshot.routeProgress.remainingDistanceMeters / snapshot.routeProgress.totalDistanceMeters
      : 0;
  const combinedRouteCoords = resolvedGeoRoute
    ? [...resolvedGeoRoute.completedCoordinates, ...resolvedGeoRoute.activeCoordinates]
    : [];
  const interpolated =
    shouldShowRiderMovement && combinedRouteCoords.length >= 2
      ? interpolateCoordinateAlongRoute(combinedRouteCoords, progressRatio)
      : { coordinate: null, headingDeg: snapshot.routeProgress.riderHeadingDeg };

  return {
    orderId: order.id,
    status: snapshot.status,
    poolingStatus: snapshot.poolingStatus,
    mapConfig,
    geoRoute: resolvedGeoRoute ?? null,
    riderCoordinate: interpolated.coordinate,
    riderHeadingDeg: interpolated.headingDeg,
    shouldShowRiderMovement,
    isScheduledPrePrep,
    scheduledRisk: snapshot.scheduledRisk,
    remainingDistanceMeters:
      resolvedGeoRoute?.remainingDistanceMeters ??
      snapshot.routeProgress.remainingDistanceMeters,
    etaMinutes: snapshot.etaMinutes,
    arrivalWindowLabel: snapshot.arrivalWindowLabel,
    connectionState: forceUnavailable ? 'unavailable' : 'disconnected_demo',
  };
}
