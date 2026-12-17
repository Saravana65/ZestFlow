import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import { DemoPaymentMethod } from '@/models';
import { colors, radius, shadows, spacing } from '@/theme';

export interface PaymentMethodCardProps {
  selectedMethod: DemoPaymentMethod | null;
  onChangePress: () => void;
  disabled?: boolean;
}

export function PaymentMethodCard({
  selectedMethod,
  onChangePress,
  disabled = false,
}: PaymentMethodCardProps) {
  const { light } = useHaptics();

  return (
    <View style={styles.card} testID="payment-method-card">
      <View style={styles.headerRow}>
        <AppText variant="subtitle">Payment Method</AppText>
        <View style={styles.simPill}>
          <AppText variant="badge" color={colors.status.info}>
            SIMULATED
          </AppText>
        </View>
      </View>

      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel="Change simulated payment method"
        disabled={disabled}
        onPress={() => {
          if (disabled) return;
          light();
          onChangePress();
        }}
        style={styles.selectorRow}
        testID="change-payment-method-button"
      >
        <View style={styles.iconWrap}>
          <Ionicons
            name={(selectedMethod?.iconName as keyof typeof Ionicons.glyphMap) ?? 'wallet-outline'}
            size={20}
            color={colors.brand.primary}
          />
        </View>
        <View style={styles.methodInfo}>
          <AppText variant="bodyMedium">
            {selectedMethod ? selectedMethod.title : 'Select payment method'}
          </AppText>
          <AppText variant="caption" color={colors.text.secondary} numberOfLines={2}>
            {selectedMethod
              ? selectedMethod.subtitle
              : 'Choose a local prototype payment option'}
          </AppText>
        </View>
        <AppText variant="captionBold" color={colors.brand.primary}>
          CHANGE
        </AppText>
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    gap: spacing.md,
    ...shadows.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  simPill: {
    backgroundColor: colors.status.infoBg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  selectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface.muted,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.brand.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodInfo: {
    flex: 1,
    gap: 2,
  },
});
