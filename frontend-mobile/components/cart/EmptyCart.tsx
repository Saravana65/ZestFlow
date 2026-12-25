import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton, AppText } from '@/components/common';
import { colors, iconSizes, radius, spacing } from '@/theme';

export interface EmptyCartProps {
  onBrowseFood: () => void;
  onExploreHome: () => void;
}

export function EmptyCart({ onBrowseFood, onExploreHome }: EmptyCartProps) {
  return (
    <View style={styles.box}>
      <View style={styles.iconCircle}>
        <Ionicons name="bag-outline" size={iconSizes.xxl} color={colors.brand.primary} />
      </View>

      <AppText variant="h2" align="center">
        Your cart is empty
      </AppText>
      <AppText variant="bodySmall" color={colors.text.secondary} align="center">
        You can browse nearby demonstration kitchens, customize dishes, and build your order.
      </AppText>

      <View style={styles.actions}>
        <AppButton label="Browse Food" fullWidth onPress={onBrowseFood} />
        <AppButton
          label="Return to Discovery"
          variant="outline"
          fullWidth
          onPress={onExploreHome}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: spacing.xxl,
    padding: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.background.primary,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    alignItems: 'center',
    gap: spacing.md,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    backgroundColor: colors.brand.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    width: '100%',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
