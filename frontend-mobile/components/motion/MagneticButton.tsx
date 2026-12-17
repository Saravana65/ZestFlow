import React, { useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { useHaptics } from '@/hooks';
import { fittsTargets, gestureResistance, interactionScales, springs } from '@/theme';

export interface MagneticButtonProps {
  children: React.ReactNode;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  forceReducedMotion?: boolean;
  testID?: string;
}

export function MagneticButton({
  children,
  onPress,
  disabled = false,
  accessibilityLabel,
  style,
  forceReducedMotion = false,
  testID,
}: MagneticButtonProps) {
  const { light } = useHaptics();
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;

  const [size, setSize] = useState({ width: 120, height: 48 });
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const scale = useSharedValue(1);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) setSize({ width, height });
  };

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value },
      { scale: scale.value },
    ],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onLayout={onLayout}
      onPress={() => {
        if (disabled) return;
        light();
        onPress();
      }}
      onPressIn={(e) => {
        if (disabled || reduced) return;
        const { locationX, locationY } = e.nativeEvent;
        const maxOff = gestureResistance.magneticMaxOffset;
        const normX = ((locationX ?? size.width / 2) / size.width - 0.5) * 2;
        const normY = ((locationY ?? size.height / 2) / size.height - 0.5) * 2;
        tx.value = withSpring(Math.max(-maxOff, Math.min(maxOff, normX * maxOff)), springs.snappy);
        ty.value = withSpring(Math.max(-maxOff, Math.min(maxOff, normY * maxOff)), springs.snappy);
        scale.value = withSpring(interactionScales.pressDown, springs.snappy);
      }}
      onPressOut={() => {
        if (reduced) return;
        tx.value = withSpring(0, springs.snappy);
        ty.value = withSpring(0, springs.snappy);
        scale.value = withSpring(1, springs.snappy);
      }}
      style={styles.hitArea}
      testID={testID}
    >
      <Animated.View style={[style, animStyle]}>{children}</Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hitArea: {
    minHeight: fittsTargets.minTouchSize,
    justifyContent: 'center',
  },
});
