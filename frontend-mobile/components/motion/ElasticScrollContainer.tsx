import React from 'react';
import { Platform, StyleProp, View, ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { gestureResistance, springs } from '@/theme';

export interface ElasticScrollContainerProps {
  children: React.ReactNode;
  direction?: 'horizontal' | 'vertical';
  style?: StyleProp<ViewStyle>;
  forceReducedMotion?: boolean;
}

export function ElasticScrollContainer({
  children,
  direction = 'horizontal',
  style,
  forceReducedMotion = false,
}: ElasticScrollContainerProps) {
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;
  const offset = useSharedValue(0);

  const pan = Gesture.Pan()
    .activeOffsetX(direction === 'horizontal' ? [-14, 14] : [-999, 999])
    .activeOffsetY(direction === 'vertical' ? [-14, 14] : [-999, 999])
    .onUpdate((e) => {
      if (reduced) return;
      const raw = direction === 'horizontal' ? e.translationX : e.translationY;
      const resisted = raw * gestureResistance.overscrollDamping;
      const max = gestureResistance.maxOverscrollPx;
      offset.value = Math.max(-max, Math.min(max, resisted));
    })
    .onEnd(() => {
      offset.value = withSpring(0, springs.gentle);
    });

  const animStyle = useAnimatedStyle(() => ({
    transform:
      direction === 'horizontal'
        ? [{ translateX: offset.value }]
        : [{ translateY: offset.value }],
  }));

  if (Platform.OS === 'web' || reduced) {
    return <View style={style}>{children}</View>;
  }

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[style, animStyle]}>{children}</Animated.View>
    </GestureDetector>
  );
}
