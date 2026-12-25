import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { useSpatialTransitionStore } from '@/animations/spatialTransition';
import { AppText } from '@/components/common/AppText';
import { colors, easings, motionDurations, shadows } from '@/theme';

/**
 * Non-blocking measured overlay that animates between a captured source rect
 * and a destination rect (or cleans up immediately on reduced motion / timeout).
 */
export function SpatialTransitionOverlay() {
  const reduced = useEffectiveReducedMotion();
  const activeKey = useSpatialTransitionStore((s) => s.activeKey);
  const sourceRect = useSpatialTransitionStore((s) => s.sourceRect);
  const destinationRect = useSpatialTransitionStore((s) => s.destinationRect);
  const label = useSpatialTransitionStore((s) => s.label);
  const backgroundColor = useSpatialTransitionStore((s) => s.backgroundColor);
  const completeTransition = useSpatialTransitionStore((s) => s.completeTransition);
  const cancelTransition = useSpatialTransitionStore((s) => s.cancelTransition);

  const left = useSharedValue(0);
  const top = useSharedValue(0);
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const borderRadius = useSharedValue(12);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (!activeKey || !sourceRect) {
      opacity.value = 0;
      return;
    }

    if (reduced) {
      completeTransition(activeKey);
      return;
    }

    left.value = sourceRect.x;
    top.value = sourceRect.y;
    width.value = sourceRect.width;
    height.value = sourceRect.height;
    borderRadius.value = sourceRect.borderRadius ?? 12;
    opacity.value = 0.96;

    const safetyTimer = setTimeout(() => {
      cancelTransition();
    }, motionDurations.screen + 120);

    return () => clearTimeout(safetyTimer);
  }, [activeKey, borderRadius, cancelTransition, completeTransition, height, left, opacity, reduced, sourceRect, top, width]);

  useEffect(() => {
    if (!activeKey || !destinationRect || reduced) return;
    const dur = motionDurations.component;
    left.value = withTiming(destinationRect.x, { duration: dur, easing: easings.easeInOut });
    // Subtle arc movement on vertical transition
    const midY = Math.min(sourceRect?.y ?? destinationRect.y, destinationRect.y) - 12;
    top.value = withSequence(
      withTiming(midY, { duration: Math.round(dur * 0.45), easing: easings.easeInOut }),
      withTiming(destinationRect.y, { duration: Math.round(dur * 0.55), easing: easings.easeInOut }),
    );
    width.value = withTiming(destinationRect.width, { duration: dur, easing: easings.easeInOut });
    height.value = withTiming(destinationRect.height, { duration: dur, easing: easings.easeInOut });
    borderRadius.value = withTiming(destinationRect.borderRadius ?? 12, {
      duration: dur,
      easing: easings.easeInOut,
    });
    opacity.value = withTiming(0, { duration: dur }, (finished) => {
      if (finished) {
        runOnJS(completeTransition)(activeKey);
      }
    });
  }, [activeKey, borderRadius, completeTransition, destinationRect, height, left, opacity, reduced, top, width]);

  const animStyle = useAnimatedStyle(() => ({
    left: left.value,
    top: top.value,
    width: width.value,
    height: height.value,
    borderRadius: borderRadius.value,
    opacity: opacity.value,
  }));

  if (!activeKey || !sourceRect || reduced) {
    return null;
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" testID="spatial-transition-overlay">
      <Animated.View
        style={[
          styles.overlayCard,
          { backgroundColor: backgroundColor ?? colors.background.primary },
          animStyle,
        ]}
      >
        {label ? (
          <AppText variant="bodySmall" color={colors.text.tertiary} numberOfLines={1}>
            {label}
          </AppText>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlayCard: {
    position: 'absolute',
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    ...shadows.md,
  },
});
