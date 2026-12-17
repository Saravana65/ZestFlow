import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { useAppTheme } from '@/hooks';
import { GeoCoordinate, GeographicTrackingViewModel } from '@/models';
import { interpolateCoordinateAlongRoute } from '@/services/geographicTrackingService';
import { iconSizes, radius, shadows, spacing } from '@/theme';

import { GeographicMapView } from './GeographicMapView';
import { GoogleMapMarker, GoogleMapPolyline } from './mapTypes';

const DEFAULT_PICKUP_COORD: GeoCoordinate = { latitude: 12.9716, longitude: 77.5946 };
const DEFAULT_DROPOFF_COORD: GeoCoordinate = { latitude: 12.9762, longitude: 77.6012 };

export interface DeliveryTrackingMapProps {
  viewModel: GeographicTrackingViewModel;
  routeProgress: number;
  restaurantName: string;
  destinationLabel: string;
  isRiderActive: boolean;
  pickupCoordinate?: GeoCoordinate;
  dropoffCoordinate?: GeoCoordinate;
  onMapError?: (reason: string) => void;
  onRetryConnection?: () => void;
  testID?: string;
}

export function DeliveryTrackingMap({
  viewModel,
  routeProgress,
  restaurantName,
  destinationLabel,
  isRiderActive,
  pickupCoordinate = DEFAULT_PICKUP_COORD,
  dropoffCoordinate = DEFAULT_DROPOFF_COORD,
  onMapError,
  onRetryConnection,
  testID = 'delivery-tracking-map',
}: DeliveryTrackingMapProps) {
  const { palette, isDark } = useAppTheme();
  const [fitMode, setFitMode] = useState<'fit' | 'rider'>('fit');
  const [zoom, setZoom] = useState(14);

  const routeStops = viewModel.geoRoute?.stops ?? [];
  const effectivePickup =
    routeStops.find((s) => s.kind === 'restaurant_pickup')?.coordinate ?? pickupCoordinate;
  const effectiveDropoff =
    routeStops.find((s) => s.kind === 'customer_destination')?.coordinate ?? dropoffCoordinate;

  const activeCoords = viewModel.geoRoute?.activeCoordinates ?? [];
  const completedCoords = viewModel.geoRoute?.completedCoordinates ?? [];
  const combinedCoords = useMemo(
    () => [...completedCoords, ...activeCoords],
    [activeCoords, completedCoords],
  );

  const interpolated = useMemo(() => {
    if (!isRiderActive) return { coordinate: null, headingDeg: viewModel.riderHeadingDeg };
    if (viewModel.riderCoordinate) {
      return { coordinate: viewModel.riderCoordinate, headingDeg: viewModel.riderHeadingDeg };
    }
    if (combinedCoords.length >= 2) {
      return interpolateCoordinateAlongRoute(combinedCoords, routeProgress);
    }
    return { coordinate: null, headingDeg: viewModel.riderHeadingDeg };
  }, [combinedCoords, isRiderActive, routeProgress, viewModel.riderCoordinate, viewModel.riderHeadingDeg]);

  const riderCoord = interpolated.coordinate;
  const riderHeading = interpolated.headingDeg;

  const markers = useMemo<GoogleMapMarker[]>(() => {
    const list: GoogleMapMarker[] = [
      {
        id: 'pickup',
        coordinate: effectivePickup,
        title: restaurantName,
        description: 'Restaurant Pickup',
        kind: 'restaurant',
        pinColor: palette.brand.primary,
      },
      {
        id: 'dropoff',
        coordinate: effectiveDropoff,
        title: destinationLabel,
        description: 'Delivery Destination',
        kind: 'customer',
        pinColor: palette.status.success,
      },
    ];

    for (const stop of routeStops) {
      if (stop.kind === 'pooled_drop' && stop.coordinate) {
        list.push({
          id: stop.id,
          coordinate: stop.coordinate,
          title: stop.label,
          kind: 'pooled_stop',
          pinColor: palette.text.tertiary,
        });
      }
    }

    if (riderCoord && isRiderActive) {
      list.push({
        id: 'rider',
        coordinate: riderCoord,
        title: 'Delivery Partner (Simulated)',
        kind: 'rider',
        headingDeg: riderHeading,
      });
    }
    return list;
  }, [
    destinationLabel,
    effectiveDropoff,
    effectivePickup,
    isRiderActive,
    palette.brand.primary,
    palette.status.success,
    palette.text.tertiary,
    restaurantName,
    riderCoord,
    riderHeading,
    routeStops,
  ]);

  const polylines = useMemo<GoogleMapPolyline[]>(() => {
    const lines: GoogleMapPolyline[] = [];
    if (completedCoords.length >= 2) {
      lines.push({
        id: 'completed-route',
        coordinates: completedCoords,
        strokeColor: palette.text.tertiary,
        strokeWidth: 4,
      });
    }
    if (activeCoords.length >= 2) {
      lines.push({
        id: 'active-route',
        coordinates: activeCoords,
        strokeColor: palette.brand.primary,
        strokeWidth: 5,
      });
    }
    return lines;
  }, [activeCoords, completedCoords, palette.brand.primary, palette.text.tertiary]);

  const fitCoords = useMemo<GeoCoordinate[] | undefined>(() => {
    if (fitMode === 'rider' && riderCoord) return undefined;
    return [effectivePickup, effectiveDropoff];
  }, [effectiveDropoff, effectivePickup, fitMode, riderCoord]);

  const center =
    fitMode === 'rider' && riderCoord
      ? riderCoord
      : {
          latitude: (effectivePickup.latitude + effectiveDropoff.latitude) / 2,
          longitude: (effectivePickup.longitude + effectiveDropoff.longitude) / 2,
        };

  return (
    <View testID={testID} style={styles.container}>
      <GeographicMapView
        center={center}
        zoom={zoom}
        markers={markers}
        polylines={polylines}
        fitCoordinates={fitCoords}
        darkMode={isDark}
        interactive
        onMapError={onMapError}
        onRetry={onRetryConnection}
        style={styles.map}
        testID="delivery-tracking-google-map"
      />

      {!viewModel.geoRoute ? (
        <View
          testID="route-unavailable-notice"
          style={[
            styles.routeNotice,
            {
              backgroundColor: palette.surface.card + 'E6',
              borderColor: palette.border.subtle,
            },
          ]}
        >
          <Ionicons name="git-branch-outline" size={iconSizes.xs} color={palette.brand.primary} />
          <AppText variant="caption" color={palette.text.secondary} style={styles.flexOne}>
            Real road route unavailable right now. Showing live street map & markers.
          </AppText>
        </View>
      ) : null}

      <View style={styles.controlsCol}>
        <AnimatedPressable
          onPress={() => {
            setFitMode('rider');
            setZoom((z) => Math.min(18, z + 1));
          }}
          testID="geo-map-zoom-in"
          accessibilityRole="button"
          accessibilityLabel="Zoom in map"
          style={[
            styles.ctrlBtn,
            { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
            shadows.sm,
          ]}
        >
          <Ionicons name="add" size={iconSizes.sm} color={palette.text.primary} />
        </AnimatedPressable>
        <AnimatedPressable
          onPress={() => setFitMode('fit')}
          testID="geo-map-fit-route"
          accessibilityRole="button"
          accessibilityLabel="Fit route"
          style={[
            styles.ctrlBtn,
            { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
            shadows.sm,
          ]}
        >
          <Ionicons name="scan-outline" size={iconSizes.sm} color={palette.text.primary} />
        </AnimatedPressable>
        <AnimatedPressable
          onPress={() => setFitMode('rider')}
          testID="geo-map-recenter"
          accessibilityRole="button"
          accessibilityLabel="Recenter map"
          style={[
            styles.ctrlBtn,
            { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
            shadows.sm,
          ]}
        >
          <Ionicons name="locate-outline" size={iconSizes.sm} color={palette.brand.primary} />
        </AnimatedPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    minHeight: 260,
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  map: {
    minHeight: 260,
  },
  routeNotice: {
    position: 'absolute',
    left: spacing.sm,
    right: 52,
    bottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  controlsCol: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    gap: spacing.xs,
  },
  ctrlBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: {
    flex: 1,
  },
});
