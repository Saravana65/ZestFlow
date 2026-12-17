import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { useAppTheme } from '@/hooks/useAppTheme';

export interface AnimatedClockRingProps {
  size?: number;
  forceReducedMotion?: boolean;
}

/**
 * Indeterminate circular clock progress ring (never displays fake percentages).
 */
export function AnimatedClockRing({
  size = 84,
  forceReducedMotion = false,
}: AnimatedClockRingProps) {
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;
  const { palette } = useAppTheme();
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      rotation.value = 0;
      return;
    }
    rotation.value = withRepeat(
      withTiming(360, { duration: 1400, easing: Easing.linear }),
      -1,
      false,
    );
  }, [reduced, rotation]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <View
      style={[
        styles.ringBase,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: palette.border.default,
        },
      ]}
      testID="animated-clock-ring"
    >
      <Animated.View
        style={[
          styles.arcOverlay,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderTopColor: palette.brand.primary,
            borderRightColor: palette.brand.primaryLight,
          },
          spinStyle,
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ringBase: {
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  arcOverlay: {
    position: 'absolute',
    borderWidth: 3,
    borderLeftColor: 'transparent',
    borderBottomColor: 'transparent',
  },
});
