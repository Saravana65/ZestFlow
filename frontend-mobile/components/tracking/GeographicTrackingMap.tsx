import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { DeliveryTrackingMap } from '@/components/maps/DeliveryTrackingMap';
import { useAppTheme } from '@/hooks';
import {
  GeographicTrackingViewModel,
  TrackingSnapshot,
} from '@/models';
import { iconSizes, radius, spacing } from '@/theme';

import { DeliveryMap } from './DeliveryMap';
import { ZestFlowScooterMarker } from './ZestFlowScooterMarker';

export interface GeographicTrackingMapProps {
  viewModel: GeographicTrackingViewModel;
  snapshot: TrackingSnapshot;
  restaurantName: string;
  destinationLabel: string;
  isRiderActive: boolean;
  onRetryConnection?: () => void;
}

/**
 * Geographic tracking container prepared for Google Maps + Phase 17G road routing.
 * When Google Maps credentials or backend road geometry are unavailable, displays
 * an explicit status banner with Retry and renders the offline schematic DeliveryMap
 * without ever misrepresenting schematic routes as live Google Maps.
 */
export function GeographicTrackingMap({
  viewModel,
  snapshot,
  restaurantName,
  destinationLabel,
  isRiderActive,
  onRetryConnection,
}: GeographicTrackingMapProps) {
  const { palette, getCardDepthStyle } = useAppTheme();
  const [mapFailedOffline, setMapFailedOffline] = React.useState(false);
  const { mapConfig } = viewModel;
  const isLiveGeoMode =
    !mapFailedOffline &&
    (mapConfig.activeMode === 'openfreemap_live' ||
      mapConfig.activeMode === 'google_maps_live');
  const isLiveGeoReady = isLiveGeoMode && viewModel.geoRoute !== null;

  return (
    <View style={styles.wrapper} testID="geographic-tracking-map">
      <View
        style={[
          styles.statusBar,
          getCardDepthStyle('card'),
          {
            backgroundColor:
              mapConfig.activeMode === 'unavailable_fallback'
                ? palette.surface.warningTint
                : palette.surface.infoTint,
            borderColor: palette.border.default,
          },
        ]}
      >
        <Ionicons
          name={isLiveGeoReady ? 'map' : 'cloud-offline-outline'}
          size={iconSizes.sm}
          color={isLiveGeoReady ? palette.status.success : palette.scribble.primary}
        />
        <AppText variant="caption" color={palette.text.secondary} style={styles.statusText}>
          {mapFailedOffline
            ? 'Offline Fallback: Unable to reach OpenFreeMap tiles. Showing schematic campus map.'
            : mapConfig.statusMessage}
        </AppText>
        {onRetryConnection ? (
          <AnimatedPressable
            onPress={() => {
              setMapFailedOffline(false);
              onRetryConnection();
            }}
            accessibilityRole="button"
            accessibilityLabel="Retry map connection"
            testID="map-retry-button"
          >
            <AppText variant="captionBold" color={palette.brand.primary}>
              Retry
            </AppText>
          </AnimatedPressable>
        ) : null}
      </View>

      {isLiveGeoMode ? (
        <DeliveryTrackingMap
          viewModel={viewModel}
          routeProgress={
            snapshot.routeProgress.totalDistanceMeters > 0
              ? 1 - snapshot.routeProgress.remainingDistanceMeters / snapshot.routeProgress.totalDistanceMeters
              : 0
          }
          restaurantName={restaurantName}
          destinationLabel={destinationLabel}
          isRiderActive={isRiderActive && viewModel.shouldShowRiderMovement}
          onMapError={() => setMapFailedOffline(true)}
          onRetryConnection={() => {
            setMapFailedOffline(false);
            onRetryConnection?.();
          }}
        />
      ) : (
        <View style={styles.mapFrame}>
          <DeliveryMap
            route={snapshot.route}
            routeProgress={snapshot.routeProgress}
            restaurantName={restaurantName}
            destinationLabel={destinationLabel}
            isRiderActive={isRiderActive && viewModel.shouldShowRiderMovement}
            simulatedRiderLabel={snapshot.simulatedRiderLabel}
          />

          {viewModel.shouldShowRiderMovement ? (
            <View style={styles.scooterOverlay} pointerEvents="none">
              <ZestFlowScooterMarker
                headingDeg={viewModel.riderHeadingDeg}
                active={isRiderActive}
              />
            </View>
          ) : null}
        </View>
      )}

      <View
        style={[
          styles.metaBar,
          {
            backgroundColor: palette.surface.card,
            borderColor: palette.border.subtle,
          },
        ]}
      >
        <AppText variant="caption" color={palette.text.tertiary}>
          Remaining: {(viewModel.remainingDistanceMeters / 1000).toFixed(2)} km
        </AppText>
        <AppText variant="captionBold" color={palette.text.primary}>
          {viewModel.isScheduledPrePrep
            ? 'Prep scheduled (no active rider yet)'
            : `ETA ${viewModel.etaMinutes} mins`}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs,
  },
  statusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
  },
  statusText: {
    flex: 1,
  },
  mapFrame: {
    position: 'relative',
  },
  scooterOverlay: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    zIndex: 3,
  },
  metaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
  },
});
