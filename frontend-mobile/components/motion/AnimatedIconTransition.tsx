import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { colors, motionDurations, springs } from '@/theme';

export interface AnimatedIconTransitionProps {
  active: boolean;
  activeName: keyof typeof Ionicons.glyphMap;
  inactiveName: keyof typeof Ionicons.glyphMap;
  size?: number;
  activeColor?: string;
  inactiveColor?: string;
  rotateOnToggle?: boolean;
  forceReducedMotion?: boolean;
}

/**
 * Cross-fade icon transition using opacity, scale, and optional rotation
 * (safe cross-platform fallback without expensive native blur passes).
 */
export function AnimatedIconTransition({
  active,
  activeName,
  inactiveName,
  size = 20,
  activeColor = colors.brand.primary,
  inactiveColor = colors.text.secondary,
  rotateOnToggle = false,
  forceReducedMotion = false,
}: AnimatedIconTransitionProps) {
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);
  const rotation = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    if (reduced) {
      scale.value = 1;
      opacity.value = 1;
      rotation.value = active ? 1 : 0;
      return;
    }
    opacity.value = withSequence(
      withTiming(0.4, { duration: motionDurations.touchFeedback }),
      withTiming(1, { duration: motionDurations.micro }),
    );
    scale.value = withSequence(
      withTiming(0.84, { duration: motionDurations.touchFeedback }),
      withSpring(1, springs.snappy),
    );
    if (rotateOnToggle) {
      rotation.value = withSpring(active ? 1 : 0, springs.snappy);
    }
  }, [active, opacity, reduced, rotateOnToggle, rotation, scale]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { scale: scale.value },
      { rotate: rotateOnToggle ? `${rotation.value * 180}deg` : '0deg' },
    ],
  }));

  return (
    <Animated.View style={animStyle}>
      <Ionicons
        name={active ? activeName : inactiveName}
        size={size}
        color={active ? activeColor : inactiveColor}
      />
    </Animated.View>
  );
}
