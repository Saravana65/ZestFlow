import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import { colors, fittsTargets, interactionScales, motionDurations, springs } from '@/theme';

export interface SquashToggleProps {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel: string;
  label?: string;
  forceReducedMotion?: boolean;
  testID?: string;
}

export function SquashToggle({
  value,
  onValueChange,
  accessibilityLabel,
  label,
  forceReducedMotion = false,
  testID,
}: SquashToggleProps) {
  const { selection } = useHaptics();
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;

  const scaleX = useSharedValue(1);
  const scaleY = useSharedValue(1);
  const thumbX = useSharedValue(value ? 20 : 0);

  useEffect(() => {
    if (reduced) {
      thumbX.value = value ? 20 : 0;
      scaleX.value = 1;
      scaleY.value = 1;
      return;
    }
    thumbX.value = withSpring(value ? 20 : 0, springs.snappy);
    scaleX.value = withSequence(
      withTiming(1.06, { duration: motionDurations.touchFeedback }),
      withSpring(1, springs.snappy),
    );
    scaleY.value = withSequence(
      withTiming(interactionScales.squashToggle, { duration: motionDurations.touchFeedback }),
      withSpring(1, springs.snappy),
    );
  }, [reduced, scaleX, scaleY, thumbX, value]);

  const trackStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: scaleX.value }, { scaleY: scaleY.value }],
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: thumbX.value }],
  }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value }}
      hitSlop={fittsTargets.hitSlopDefault}
      onPress={() => {
        selection();
        onValueChange(!value);
      }}
      onPressIn={() => {
        if (reduced) return;
        scaleY.value = withTiming(interactionScales.squashToggle, {
          duration: motionDurations.touchFeedback,
        });
      }}
      onPressOut={() => {
        if (reduced) return;
        scaleY.value = withSpring(1, springs.snappy);
      }}
      style={styles.touchWrap}
      testID={testID}
    >
      {label ? <AppText variant="bodySmall">{label}</AppText> : null}
      <Animated.View
        style={[
          styles.track,
          { backgroundColor: value ? colors.brand.primary : colors.border.default },
          trackStyle,
        ]}
      >
        <Animated.View style={[styles.thumb, thumbStyle]} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: fittsTargets.minTouchSize,
    justifyContent: 'center',
  },
  track: {
    width: 48,
    height: 28,
    borderRadius: 14,
    padding: 4,
    justifyContent: 'center',
  },
  thumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.surface.card,
  },
});
