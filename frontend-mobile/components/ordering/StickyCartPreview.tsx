import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedPressable, AppText } from '@/components/common';
import { useHaptics } from '@/hooks';
import { demoRepository } from '@/services';
import { useCartStore } from '@/stores';
import { colors, durations, iconSizes, layout, radius, shadows, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface StickyCartPreviewProps {
  onViewCart?: () => void;
}

export function StickyCartPreview({ onViewCart }: StickyCartPreviewProps) {
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const reducedMotion = useReducedMotion();

  const items = useCartStore((s) => s.items);
  const activeRestaurantId = useCartStore((s) => s.activeRestaurantId);

  const totalItems = items.reduce((sum, entry) => sum + entry.quantity, 0);
  const subtotal = items.reduce(
    (sum, entry) => sum + entry.foodItem.price * entry.quantity,
    0,
  );

  if (totalItems === 0) return null;

  const restaurant = activeRestaurantId
    ? demoRepository.getRestaurantById(activeRestaurantId)
    : undefined;

  return (
    <Animated.View
      entering={reducedMotion ? undefined : FadeInDown.duration(durations.normal)}
      exiting={reducedMotion ? undefined : FadeOutDown.duration(durations.fast)}
      style={[
        styles.wrapper,
        { paddingBottom: Math.max(insets.bottom, spacing.sm) },
      ]}
    >
      <AnimatedPressable
        onPress={() => {
          haptics.light();
          if (onViewCart) onViewCart();
          else router.push('/cart');
        }}
        accessibilityRole="button"
        accessibilityLabel={`View cart, ${totalItems} items, ${formatINR(subtotal)}`}
        style={styles.bar}
      >
        <View style={styles.leftCol}>
          <AppText variant="subtitle" color={colors.text.inverse}>
            {totalItems} {totalItems === 1 ? 'item' : 'items'} | {formatINR(subtotal)}
          </AppText>
          {restaurant ? (
            <AppText variant="caption" color={colors.status.successBg} numberOfLines={1}>
              From {restaurant.name}
            </AppText>
          ) : null}
        </View>

        <View style={styles.rightRow}>
          <AppText variant="button" color={colors.text.inverse}>
            View Cart
          </AppText>
          <Ionicons name="bag-handle" size={iconSizes.sm} color={colors.text.inverse} />
        </View>
      </AnimatedPressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: layout.screenHorizontal,
    paddingTop: spacing.xs,
    backgroundColor: 'transparent',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.status.success,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    gap: spacing.sm,
    ...shadows.floating,
  },
  leftCol: {
    flex: 1,
    gap: spacing.xxs,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
