import React from 'react';
import { Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { usePressScale } from '@/animations';
import { useHaptics } from '@/hooks';
import { interactionScales } from '@/theme';

const AnimatedPressableBase = Animated.createAnimatedComponent(Pressable);

export interface AnimatedPressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  hapticFeedback?: boolean;
}

export function AnimatedPressable({
  children,
  style,
  scaleTo = interactionScales.pressDown,
  hapticFeedback = false,
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  ...rest
}: AnimatedPressableProps) {
  const { animatedStyle, onPressIn: scaleIn, onPressOut: scaleOut } = usePressScale(scaleTo);
  const haptics = useHaptics();

  return (
    <AnimatedPressableBase
      disabled={disabled}
      onPressIn={(event) => {
        if (!disabled) scaleIn();
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        scaleOut();
        onPressOut?.(event);
      }}
      onPress={(event) => {
        if (hapticFeedback && !disabled) {
          haptics.light();
        }
        onPress?.(event);
      }}
      style={[animatedStyle, style]}
      {...rest}
    >
      {children}
    </AnimatedPressableBase>
  );
}
