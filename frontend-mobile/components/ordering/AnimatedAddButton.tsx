import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import { AnimatedPressable, AppText } from '@/components/common';
import { useHaptics } from '@/hooks';
import { FoodItem } from '@/models';
import { useCartStore } from '@/stores';
import { colors, durations, iconSizes, radius, shadows, spacing } from '@/theme';

export interface AnimatedAddButtonProps {
  item: FoodItem;
  restaurantClosed?: boolean;
  onCustomizePress?: (item: FoodItem) => void;
  onRestaurantConflict?: (item: FoodItem, existingRestaurantId: string) => void;
  style?: StyleProp<ViewStyle>;
  controlled?: { quantity: number; onChange: (quantity: number) => void };
}

export function AnimatedAddButton({
  item,
  restaurantClosed = false,
  onCustomizePress,
  onRestaurantConflict,
  style,
  controlled,
}: AnimatedAddButtonProps) {
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();
  const localQuantity = useCartStore(
    (s) => s.items.find((entry) => entry.foodItem.id === item.id)?.quantity ?? 0,
  );
  const tryAddItem = useCartStore((s) => s.tryAddItem);
  const incrementItem = useCartStore((s) => s.incrementItem);
  const decrementItem = useCartStore((s) => s.decrementItem);

  const quantity = controlled?.quantity ?? localQuantity;
  const isDisabled = restaurantClosed || !item.isAvailable;

  if (isDisabled) {
    return (
      <View
        accessibilityLabel={`${item.name} unavailable`}
        style={[styles.disabledBox, style]}
      >
        <AppText variant="overline" color={colors.text.tertiary} numberOfLines={1}>
          {item.availabilityStatus === 'sold_out' ? 'SOLD OUT' : 'UNAVAILABLE'}
        </AppText>
      </View>
    );
  }

  if (!controlled && item.customizationAvailable && quantity === 0 && onCustomizePress) {
    return (
      <AnimatedPressable
        onPress={() => {
          haptics.light();
          onCustomizePress(item);
        }}
        accessibilityRole="button"
        accessibilityLabel={`Customize ${item.name}`}
        style={[styles.addButton, style]}
      >
        <AppText variant="button" color={colors.status.success}>
          ADD
        </AppText>
        <AppText variant="overline" color={colors.text.tertiary}>
          CUSTOMIZABLE
        </AppText>
      </AnimatedPressable>
    );
  }

  const handleAdd = () => {
    if (controlled) { controlled.onChange(1); return; }
    const res = tryAddItem(item);
    if (!res.added && res.reason === 'different_restaurant' && res.conflictRestaurantId) {
      onRestaurantConflict?.(item, res.conflictRestaurantId);
      return;
    }
    if (res.added) {
      haptics.success();
    }
  };

  if (quantity <= 0) {
    return (
      <AnimatedPressable
        onPress={handleAdd}
        accessibilityRole="button"
        accessibilityLabel={`Add ${item.name} to cart`}
        style={[styles.addButton, style]}
      >
        <AppText variant="button" color={colors.status.success}>
          ADD
        </AppText>
      </AnimatedPressable>
    );
  }

  return (
    <Animated.View
      entering={reducedMotion ? undefined : FadeIn.duration(durations.fast)}
      style={[styles.stepper, style]}
    >
      <AnimatedPressable
        onPress={() => {
          haptics.selection();
          if (controlled) controlled.onChange(quantity - 1);
          else decrementItem(item.id);
        }}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`Decrease ${item.name} quantity`}
        style={styles.stepBtn}
      >
        <Ionicons name="remove" size={iconSizes.sm} color={colors.status.success} />
      </AnimatedPressable>

      <AppText variant="button" color={colors.status.success} style={styles.qtyText}>
        {quantity}
      </AppText>

      <AnimatedPressable
        onPress={() => {
          haptics.selection();
          if (controlled) controlled.onChange(quantity + 1);
          else if (item.customizationAvailable && onCustomizePress) {
            onCustomizePress(item);
          } else {
            incrementItem(item.id);
          }
        }}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={`Increase ${item.name} quantity`}
        style={styles.stepBtn}
      >
        <Ionicons name="add" size={iconSizes.sm} color={colors.status.success} />
      </AnimatedPressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  addButton: {
    minWidth: 96,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.background.primary,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },
  stepper: {
    minWidth: 96,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background.primary,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.status.success,
    paddingHorizontal: spacing.xs,
    ...shadows.sm,
  },
  stepBtn: {
    width: 28,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyText: {
    minWidth: 20,
    textAlign: 'center',
  },
  disabledBox: {
    minWidth: 96,
    height: 34,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.surface.muted,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
