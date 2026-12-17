import React from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { gestureResistance, springs } from '@/theme';

export interface VelocityTiltCardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  forceReducedMotion?: boolean;
}

export function VelocityTiltCard({
  children,
  style,
  forceReducedMotion = false,
}: VelocityTiltCardProps) {
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;
  const tiltDeg = useSharedValue(0);

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .onUpdate((e) => {
      if (reduced) return;
      const maxDeg = gestureResistance.maxVelocityTiltDeg;
      const next = Math.max(-maxDeg, Math.min(maxDeg, e.velocityX / 350));
      tiltDeg.value = next;
    })
    .onEnd(() => {
      tiltDeg.value = withSpring(0, springs.gentle);
    });

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${tiltDeg.value}deg` }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[style, animStyle]}>{children}</Animated.View>
    </GestureDetector>
  );
}
