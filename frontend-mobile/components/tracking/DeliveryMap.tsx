import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { useAppTheme } from '@/hooks';
import { DemonstrationRoute, RouteProgressState } from '@/models';
import { colors, radius, shadows, spacing } from '@/theme';

import { AnimatedRiderMarker } from './AnimatedRiderMarker';
import { DestinationMarker } from './DestinationMarker';
import { RestaurantMarker } from './RestaurantMarker';

export interface DeliveryMapProps {
  route: DemonstrationRoute;
  routeProgress: RouteProgressState;
  restaurantName: string;
  destinationLabel: string;
  isRiderActive: boolean;
  simulatedRiderLabel?: string;
}

/**
 * Offline-capable schematic campus delivery map.
 * Uses normalized schematic coordinates (not real geographic road tiles).
 */
export function DeliveryMap({
  route,
  routeProgress,
  restaurantName,
  destinationLabel,
  isRiderActive,
  simulatedRiderLabel,
}: DeliveryMapProps) {
  const { palette, isDark } = useAppTheme();
  const [size, setSize] = useState({ width: 340, height: 220 });
  const [zoomScale, setZoomScale] = useState(1);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setSize({ width, height });
    }
  };

  const startPt = route.points[0] ?? { x: 0.15, y: 0.8 };
  const endPt = route.points[route.points.length - 1] ?? { x: 0.85, y: 0.2 };
  const canvasBg = isDark ? palette.surface.muted : '#F6F7FA';
  const gridColor = isDark ? palette.border.subtle : '#E7E9F0';

  return (
    <View
      style={[
        styles.outer,
        { backgroundColor: canvasBg, borderColor: palette.border.subtle },
      ]}
      testID="delivery-map"
    >
      <View
        onLayout={onLayout}
        style={[styles.canvas, { transform: [{ scale: zoomScale }] }]}
      >
        {/* Schematic grid lines */}
        <View style={[styles.gridLineH, { top: '33%', backgroundColor: gridColor }]} />
        <View style={[styles.gridLineH, { top: '66%', backgroundColor: gridColor }]} />
        <View style={[styles.gridLineV, { left: '33%', backgroundColor: gridColor }]} />
        <View style={[styles.gridLineV, { left: '66%', backgroundColor: gridColor }]} />

        {/* Route segments */}
        {route.segments.map((seg, idx) => {
          const x1 = seg.from.x * size.width;
          const y1 = seg.from.y * size.height;
          const x2 = seg.to.x * size.width;
          const y2 = seg.to.y * size.height;
          const length = Math.hypot(x2 - x1, y2 - y1);
          const angleDeg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
          const isCompletedSeg = idx < routeProgress.currentSegmentIndex || routeProgress.isCompleted;
          const midX = (x1 + x2) / 2;
          const midY = (y1 + y2) / 2;

          return (
            <View
              key={seg.id}
              style={[
                styles.segmentLine,
                {
                  width: length,
                  left: midX - length / 2,
                  top: midY - 2,
                  transform: [{ rotate: `${angleDeg}deg` }],
                  backgroundColor: isCompletedSeg
                    ? colors.status.success
                    : colors.brand.primaryLight,
                },
              ]}
            />
          );
        })}

        <View
          style={[
            styles.markerAnchor,
            {
              left: startPt.x * size.width - 42,
              top: startPt.y * size.height - 24,
            },
          ]}
        >
          <RestaurantMarker name={restaurantName} />
        </View>

        <View
          style={[
            styles.markerAnchor,
            {
              left: endPt.x * size.width - 44,
              top: endPt.y * size.height - 24,
            },
          ]}
        >
          <DestinationMarker label={destinationLabel} />
        </View>

        <AnimatedRiderMarker
          position={routeProgress.riderPosition}
          headingDeg={routeProgress.riderHeadingDeg}
          mapWidth={size.width}
          mapHeight={size.height}
          isActive={isRiderActive}
          label={simulatedRiderLabel}
        />
      </View>

      <View
        style={[
          styles.attributionPill,
          {
            backgroundColor: isDark ? palette.surface.card + 'E6' : 'rgba(255,255,255,0.9)',
            borderColor: palette.border.subtle,
          },
        ]}
      >
        <AppText variant="overline" color={palette.text.secondary}>
          SCHEMATIC CAMPUS ROUTE • LOCAL DEMO
        </AppText>
      </View>

      <View style={styles.controls}>
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel="Zoom in schematic map"
          onPress={() => setZoomScale((s) => Math.min(1.25, Number((s + 0.1).toFixed(2))))}
          style={[
            styles.controlBtn,
            { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
          ]}
          testID="map-zoom-in"
        >
          <Ionicons name="add" size={18} color={palette.text.primary} />
        </AnimatedPressable>
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel="Recenter schematic map"
          onPress={() => setZoomScale(1)}
          style={[
            styles.controlBtn,
            { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
          ]}
          testID="map-recenter"
        >
          <Ionicons name="locate" size={16} color={palette.brand.primary} />
        </AnimatedPressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    height: 224,
    borderRadius: radius.xl,
    overflow: 'hidden',
    backgroundColor: '#F6F7FA',
    borderWidth: 1,
    borderColor: colors.border.subtle,
    position: 'relative',
  },
  canvas: {
    flex: 1,
    position: 'relative',
  },
  gridLineH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: '#E7E9F0',
  },
  gridLineV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: '#E7E9F0',
  },
  segmentLine: {
    position: 'absolute',
    height: 4,
    borderRadius: 2,
  },
  markerAnchor: {
    position: 'absolute',
    zIndex: 5,
  },
  attributionPill: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.xs,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  controls: {
    position: 'absolute',
    right: spacing.sm,
    bottom: spacing.sm,
    gap: spacing.xs,
  },
  controlBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border.subtle,
    ...shadows.sm,
  },
});
