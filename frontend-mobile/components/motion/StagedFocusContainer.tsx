import React, { useEffect } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { springs } from '@/theme';

export interface StagedFocusContainerProps {
  focused: boolean;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  forceReducedMotion?: boolean;
}

export function StagedFocusContainer({
  focused,
  children,
  style,
  forceReducedMotion = false,
}: StagedFocusContainerProps) {
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reduced) {
      scale.value = 1;
      return;
    }
    scale.value = withSpring(focused ? 1.015 : 1, springs.gentle);
  }, [focused, reduced, scale]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return <Animated.View style={[style, animStyle]}>{children}</Animated.View>;
}
