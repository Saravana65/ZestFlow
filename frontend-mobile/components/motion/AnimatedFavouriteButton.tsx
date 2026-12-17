import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { useHaptics } from '@/hooks';
import { colors, fittsTargets, interactionScales, motionDurations, springs } from '@/theme';

export interface AnimatedFavouriteButtonProps {
  isFavorite: boolean;
  onToggle: () => void;
  accessibilityLabel: string;
  size?: number;
  inactiveColor?: string;
  forceReducedMotion?: boolean;
  testID?: string;
}

export function AnimatedFavouriteButton({
  isFavorite,
  onToggle,
  accessibilityLabel,
  size = 20,
  inactiveColor = colors.text.inverse,
  forceReducedMotion = false,
  testID,
}: AnimatedFavouriteButtonProps) {
  const { selection } = useHaptics();
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;
  const scale = useSharedValue(1);

  useEffect(() => {
    if (reduced) {
      scale.value = 1;
      return;
    }
    scale.value = withSequence(
      withTiming(interactionScales.squashToggle, { duration: motionDurations.touchFeedback }),
      withSpring(isFavorite ? interactionScales.heartPop : 1, springs.bouncy),
      withSpring(1, springs.gentle),
    );
  }, [isFavorite, reduced, scale]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: isFavorite }}
      hitSlop={fittsTargets.hitSlopDefault}
      onPress={() => {
        selection();
        onToggle();
      }}
      style={styles.btn}
      testID={testID}
    >
      <Animated.View style={iconStyle}>
        <Ionicons
          name={isFavorite ? 'heart' : 'heart-outline'}
          size={size}
          color={isFavorite ? colors.status.error : inactiveColor}
        />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
