import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { easings, motionDurations } from '@/theme';

export type ClipRevealDirection = 'bottom' | 'top' | 'left' | 'right' | 'center';

export interface MaskedRevealProps {
  visible: boolean;
  children: React.ReactNode;
  direction?: ClipRevealDirection;
  style?: StyleProp<ViewStyle>;
  forceReducedMotion?: boolean;
}

export function MaskedReveal({
  visible,
  children,
  direction = 'bottom',
  style,
  forceReducedMotion = false,
}: MaskedRevealProps) {
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;
  const progress = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      progress.value = visible ? 1 : 0;
      return;
    }
    progress.value = withTiming(visible ? 1 : 0, {
      duration: motionDurations.component,
      easing: easings.decelerate,
    });
  }, [progress, reduced, visible]);

  const animStyle = useAnimatedStyle(() => {
    const offset = (1 - progress.value) * 12;
    const translateX =
      direction === 'left' ? -offset : direction === 'right' ? offset : 0;
    const translateY =
      direction === 'top' ? -offset : direction === 'bottom' ? offset : 0;
    const scale = direction === 'center' ? 0.94 + progress.value * 0.06 : 1;

    return {
      opacity: progress.value,
      transform: [{ translateX }, { translateY }, { scale }],
    };
  });

  return (
    <Animated.View style={[styles.clip, style, animStyle]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
  },
});
