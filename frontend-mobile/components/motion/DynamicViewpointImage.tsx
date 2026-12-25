import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  Extrapolation,
  SharedValue,
  interpolate,
  useAnimatedStyle,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { FoodImage } from '@/components/food/FoodImage';
import { ImageAssetSource } from '@/models';
import { visualEffectTokens } from '@/theme';

export interface DynamicViewpointImageProps {
  uri: ImageAssetSource;
  aspectRatio?: number;
  borderRadius?: number;
  scrollOffset?: SharedValue<number>;
  parallaxRange?: [number, number];
  maxShiftPx?: number;
  showBottomScrim?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

/**
 * Adds subtle scroll-driven viewpoint depth (translateY + micro-scale)
 * inside a clipped concentric container. Falls back to static framing when
 * reduced motion is enabled or no scrollOffset is provided.
 */
export function DynamicViewpointImage({
  uri,
  aspectRatio = 16 / 9,
  borderRadius = 16,
  scrollOffset,
  parallaxRange = [0, 320],
  maxShiftPx = visualEffectTokens.dynamicViewpoint.maxParallaxPx,
  showBottomScrim = false,
  accessibilityLabel,
  style,
  children,
}: DynamicViewpointImageProps) {
  const reduced = useEffectiveReducedMotion();

  const animatedStyle = useAnimatedStyle(() => {
    if (reduced || !scrollOffset) {
      return {
        transform: [{ translateY: 0 }, { scale: 1 }],
      };
    }
    const translateY = interpolate(
      scrollOffset.value,
      parallaxRange,
      [-maxShiftPx * 0.4, maxShiftPx],
      Extrapolation.CLAMP,
    );
    const scale = interpolate(
      scrollOffset.value,
      parallaxRange,
      [1.04, 1.0],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ translateY }, { scale }],
    };
  });

  return (
    <View style={[styles.clip, { borderRadius }, style]}>
      <Animated.View style={animatedStyle}>
        <FoodImage
          uri={uri}
          aspectRatio={aspectRatio}
          borderRadius={borderRadius}
          showBottomScrim={showBottomScrim}
          accessibilityLabel={accessibilityLabel}
        />
      </Animated.View>
      {children ? <View style={StyleSheet.absoluteFill}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
    position: 'relative',
  },
});
