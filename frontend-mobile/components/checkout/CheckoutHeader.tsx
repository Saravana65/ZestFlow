import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import { colors, spacing } from '@/theme';

export interface CheckoutHeaderProps {
  restaurantName?: string;
  itemCount?: number;
  onBack: () => void;
  disabled?: boolean;
  badgeLabel?: string;
}

export function CheckoutHeader({
  restaurantName,
  itemCount,
  onBack,
  disabled = false,
  badgeLabel = 'DEMO',
}: CheckoutHeaderProps) {
  const { light } = useHaptics();

  const handleBack = () => {
    if (disabled) return;
    light();
    onBack();
  };

  return (
    <View style={styles.container}>
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel="Go back to cart"
        disabled={disabled}
        onPress={handleBack}
        style={styles.backButton}
        testID="checkout-back-button"
      >
        <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
      </AnimatedPressable>

      <View style={styles.titleBlock}>
        <AppText variant="title" numberOfLines={1}>
          Checkout
        </AppText>
        {restaurantName ? (
          <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
            {restaurantName}
            {typeof itemCount === 'number' && itemCount > 0
              ? ` • ${itemCount} ${itemCount === 1 ? 'item' : 'items'}`
              : ''}
          </AppText>
        ) : null}
      </View>

      <View style={styles.prototypePill}>
        <AppText variant="badge" color={colors.brand.primary}>
          {badgeLabel}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
    gap: spacing.md,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface.muted,
  },
  titleBlock: {
    flex: 1,
  },
  prototypePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 999,
    backgroundColor: colors.brand.primaryTint,
    borderWidth: 1,
    borderColor: colors.brand.primaryTintStrong,
  },
});
