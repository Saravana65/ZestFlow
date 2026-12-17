import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { colors, iconSizes, radius, shadows, spacing } from '@/theme';

export interface QuantitySelectorProps {
  quantity: number;
  onAdd: () => void;
  onIncrement: () => void;
  onDecrement: () => void;
  minWidth?: number;
  style?: StyleProp<ViewStyle>;
}

export function QuantitySelector({
  quantity,
  onAdd,
  onIncrement,
  onDecrement,
  minWidth = 96,
  style,
}: QuantitySelectorProps) {
  if (quantity <= 0) {
    return (
      <AnimatedPressable
        onPress={onAdd}
        hapticFeedback
        accessibilityRole="button"
        accessibilityLabel="Add item to cart"
        style={[styles.addButton, { minWidth }, style]}
      >
        <AppText variant="button" color={colors.status.success}>
          ADD
        </AppText>
      </AnimatedPressable>
    );
  }

  return (
    <View style={[styles.stepperContainer, { minWidth }, style]}>
      <AnimatedPressable
        onPress={onDecrement}
        hapticFeedback
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Decrease quantity"
        style={styles.stepButton}
      >
        <Ionicons name="remove" size={iconSizes.sm} color={colors.status.success} />
      </AnimatedPressable>

      <AppText variant="button" color={colors.status.success} style={styles.countText}>
        {quantity}
      </AppText>

      <AnimatedPressable
        onPress={onIncrement}
        hapticFeedback
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel="Increase quantity"
        style={styles.stepButton}
      >
        <Ionicons name="add" size={iconSizes.sm} color={colors.status.success} />
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  addButton: {
    height: 36,
    paddingHorizontal: spacing.base,
    backgroundColor: colors.surface.card,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },
  stepperContainer: {
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface.card,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.status.success,
    paddingHorizontal: spacing.xs,
    ...shadows.sm,
  },
  stepButton: {
    width: 28,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countText: {
    minWidth: 20,
    textAlign: 'center',
  },
});
