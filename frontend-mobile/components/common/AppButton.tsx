import React from 'react';
import { ActivityIndicator, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { buttonHeights, colors, radius, shadows, spacing, touchTargets } from '@/theme';

import { AnimatedPressable } from './AnimatedPressable';
import { AppText } from './AppText';

export type AppButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost';
export type AppButtonSize = 'sm' | 'md' | 'lg';

export interface AppButtonProps {
  label: string;
  onPress?: () => void;
  variant?: AppButtonVariant;
  size?: AppButtonSize;
  fullWidth?: boolean;
  disabled?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  disabled = false,
  loading = false,
  leftIcon,
  rightIcon,
  style,
  accessibilityLabel,
}: AppButtonProps) {
  const isDisabled = disabled || loading;

  const containerVariantStyle: ViewStyle =
    variant === 'primary'
      ? { backgroundColor: colors.brand.primary, ...shadows.sm }
      : variant === 'secondary'
        ? { backgroundColor: colors.brand.secondary, ...shadows.sm }
        : variant === 'outline'
          ? {
              backgroundColor: colors.background.primary,
              borderWidth: 1,
              borderColor: colors.border.default,
            }
          : { backgroundColor: 'transparent' };

  const textColor =
    variant === 'primary' || variant === 'secondary'
      ? colors.text.inverse
      : variant === 'outline'
        ? colors.brand.primary
        : colors.text.primary;

  return (
    <AnimatedPressable
      onPress={onPress}
      disabled={isDisabled}
      hapticFeedback
      hitSlop={size === 'sm' ? touchTargets.hitSlop : undefined}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={[
        styles.base,
        {
          height: buttonHeights[size],
          paddingHorizontal: size === 'sm' ? spacing.md : spacing.base,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          opacity: isDisabled ? 0.55 : 1,
        },
        containerVariantStyle,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <View style={styles.contentRow}>
          {leftIcon ? <View style={styles.iconSlot}>{leftIcon}</View> : null}
          <AppText variant="button" color={textColor} numberOfLines={1}>
            {label}
          </AppText>
          {rightIcon ? <View style={styles.iconSlot}>{rightIcon}</View> : null}
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  iconSlot: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
