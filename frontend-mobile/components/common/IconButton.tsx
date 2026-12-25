import React from 'react';
import { StyleProp, StyleSheet, ViewStyle } from 'react-native';

import { colors, radius, shadows } from '@/theme';

import { AnimatedPressable } from './AnimatedPressable';

export interface IconButtonProps {
  icon: React.ReactNode;
  onPress?: () => void;
  size?: number;
  variant?: 'surface' | 'tinted' | 'ghost';
  disabled?: boolean;
  accessibilityLabel: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

export function IconButton({
  icon,
  onPress,
  size = 40,
  variant = 'surface',
  disabled = false,
  accessibilityLabel,
  testID,
  style,
}: IconButtonProps) {
  const variantStyle: ViewStyle =
    variant === 'surface'
      ? {
          backgroundColor: colors.surface.card,
          borderWidth: 1,
          borderColor: colors.border.subtle,
          ...shadows.sm,
        }
      : variant === 'tinted'
        ? { backgroundColor: colors.brand.primaryTint }
        : { backgroundColor: 'transparent' };

  return (
    <AnimatedPressable
      onPress={onPress}
      disabled={disabled}
      hapticFeedback
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: radius.pill,
          opacity: disabled ? 0.5 : 1,
        },
        variantStyle,
        style,
      ]}
    >
      {icon}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
