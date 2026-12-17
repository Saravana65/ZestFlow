import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { useAppTheme } from '@/hooks';
import { GeoCoordinate } from '@/models';
import { iconSizes, radius, shadows, spacing } from '@/theme';

import { GoogleMapView } from './GoogleMapView';

export interface LocationPickerMapProps {
  center: GeoCoordinate;
  onCenterChangeComplete: (coordinate: GeoCoordinate) => void;
  onUseCurrentLocation: () => void;
  locating?: boolean;
  onRetry?: () => void;
  testID?: string;
}

export function LocationPickerMap({
  center,
  onCenterChangeComplete,
  onUseCurrentLocation,
  locating = false,
  onRetry,
  testID = 'location-picker-map',
}: LocationPickerMapProps) {
  const { palette, isDark } = useAppTheme();

  return (
    <View testID={testID} style={styles.wrapper}>
      <GoogleMapView
        center={center}
        zoom={16}
        darkMode={isDark}
        interactive
        onCenterChangeComplete={onCenterChangeComplete}
        onRetry={onRetry}
        style={styles.map}
        testID="location-picker-google-map"
      />

      {/* Fixed central delivery pin */}
      <View pointerEvents="none" style={styles.centerPinOverlay}>
        <View
          style={[
            styles.pinBubble,
            { backgroundColor: palette.brand.primary },
            shadows.md,
          ]}
        >
          <Ionicons name="location" size={iconSizes.md} color={palette.text.inverse} />
        </View>
        <View style={[styles.pinStem, { backgroundColor: palette.brand.primary }]} />
        <View style={styles.pinShadow} />
      </View>

      {/* Current location floating CTA */}
      <AnimatedPressable
        onPress={onUseCurrentLocation}
        disabled={locating}
        testID="picker-current-location-btn"
        accessibilityRole="button"
        accessibilityLabel="Use my current GPS location"
        style={[
          styles.locateBtn,
          {
            backgroundColor: palette.surface.card,
            borderColor: palette.border.subtle,
          },
          shadows.sm,
        ]}
      >
        <Ionicons
          name="locate"
          size={iconSizes.sm}
          color={palette.brand.primary}
        />
        <AppText variant="captionBold" color={palette.text.primary}>
          {locating ? 'Locating…' : 'Current GPS'}
        </AppText>
      </AnimatedPressable>

      {/* Mandatory Google attribution */}
      <View
        pointerEvents="none"
        style={[
          styles.attributionBadge,
          { backgroundColor: palette.surface.card + 'CC' },
        ]}
      >
        <AppText variant="caption" color={palette.text.tertiary}>
          Map data © Google
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    height: 250,
    borderRadius: radius.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  map: {
    flex: 1,
    minHeight: 250,
  },
  centerPinOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 28,
  },
  pinBubble: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinStem: {
    width: 3,
    height: 10,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  pinShadow: {
    width: 12,
    height: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.28)',
    marginTop: 1,
  },
  locateBtn: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  attributionBadge: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
});
