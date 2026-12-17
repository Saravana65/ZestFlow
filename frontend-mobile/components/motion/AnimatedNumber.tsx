import React, { useEffect, useRef } from 'react';
import { StyleProp, TextStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { AppText } from '@/components/common/AppText';
import { colors, motionDurations, springs, TypographyVariant } from '@/theme';

export interface AnimatedNumberProps {
  value: number;
  formatter?: (val: number) => string;
  variant?: TypographyVariant;
  color?: string;
  style?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
  forceReducedMotion?: boolean;
  testID?: string;
}

/**
 * Displays an authoritative numeric value with tabular-nums alignment and a subtle
 * UI-thread pulse when the value changes, never showing fabricated intermediate totals.
 */
export function AnimatedNumber({
  value,
  formatter = (v) => String(v),
  variant = 'price',
  color = colors.text.primary,
  style,
  accessibilityLabel,
  forceReducedMotion = false,
  testID,
}: AnimatedNumberProps) {
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;
  const prevValue = useRef(value);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (prevValue.current !== value) {
      prevValue.current = value;
      if (!reduced) {
        scale.value = withSequence(
          withTiming(1.06, { duration: motionDurations.touchFeedback }),
          withSpring(1, springs.snappy),
        );
        opacity.value = withSequence(
          withTiming(0.75, { duration: motionDurations.touchFeedback }),
          withTiming(1, { duration: motionDurations.micro }),
        );
      } else {
        scale.value = 1;
        opacity.value = 1;
      }
    }
  }, [opacity, reduced, scale, value]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const formatted = formatter(value);

  return (
    <Animated.View style={animStyle}>
      <AppText
        variant={variant}
        color={color}
        tabularNums
        accessibilityLabel={accessibilityLabel ?? formatted}
        style={style}
        testID={testID}
      >
        {formatted}
      </AppText>
    </Animated.View>
  );
}
