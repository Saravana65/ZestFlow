import React, { useEffect } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { easings, visualEffectTokens } from '@/theme';

export interface FadeSweepProps {
  children: React.ReactNode;
  direction?: 'bottom' | 'left' | 'right' | 'top';
  delayMs?: number;
  distance?: number;
  durationMs?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Smooth opacity + directional sweep entrance for section headings,
 * promo highlights, savings banners, Live-Pulse highlights, and order confirmations.
 */
export function FadeSweep({
  children,
  direction = 'bottom',
  delayMs = 0,
  distance = visualEffectTokens.fadeSweep.sweepOffsetPx,
  durationMs = visualEffectTokens.fadeSweep.durationMs,
  style,
}: FadeSweepProps) {
  const reduced = useEffectiveReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      progress.value = 1;
      return;
    }
    progress.value = withDelay(
      delayMs,
      withTiming(1, {
        duration: durationMs,
        easing: easings.decelerate,
      }),
    );
  }, [delayMs, durationMs, progress, reduced]);

  const animStyle = useAnimatedStyle(() => {
    const offset = (1 - progress.value) * distance;
    const translateX =
      direction === 'left' ? -offset : direction === 'right' ? offset : 0;
    const translateY =
      direction === 'top' ? -offset : direction === 'bottom' ? offset : 0;

    return {
      opacity: progress.value,
      transform: [{ translateX }, { translateY }],
    };
  });

  return <Animated.View style={[style, animStyle]}>{children}</Animated.View>;
}
