import React from 'react';
import { DimensionValue, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, { interpolate, useAnimatedStyle } from 'react-native-reanimated';

import { useShimmerProgress } from '@/animations';
import { colors, radius } from '@/theme';

export interface SkeletonLoaderProps {
  width?: DimensionValue;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonLoader({
  width = '100%',
  height,
  borderRadius = radius.md,
  style,
}: SkeletonLoaderProps) {
  const progress = useShimmerProgress(true);

  const animatedStyle = useAnimatedStyle(() => {
    const opacity = interpolate(progress.value, [0, 0.5, 1], [0.55, 1, 0.55]);
    return { opacity };
  });

  return (
    <Animated.View
      accessibilityLabel="Loading placeholder"
      style={[
        styles.base,
        { width, height, borderRadius },
        animatedStyle,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.surface.skeleton,
  },
});
