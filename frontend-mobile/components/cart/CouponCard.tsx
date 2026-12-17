import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { DemoCoupon } from '@/models';
import { colors, iconSizes, radius, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface CouponCardProps {
  appliedCoupon: DemoCoupon | null;
  discountAmount: number;
  onOpenCoupons: () => void;
  onRemoveCoupon: () => void;
}

export function CouponCard({
  appliedCoupon,
  discountAmount,
  onOpenCoupons,
  onRemoveCoupon,
}: CouponCardProps) {
  if (appliedCoupon) {
    return (
      <View style={[styles.card, styles.appliedCard]}>
        <View style={styles.leftRow}>
          <MaterialCommunityIcons
            name="brightness-percent"
            size={iconSizes.md}
            color={colors.status.success}
          />
          <View style={styles.textCol}>
            <AppText variant="subtitle" color={colors.status.successDark}>
              {appliedCoupon.code} applied (Demo)
            </AppText>
            <AppText variant="caption" color={colors.text.secondary}>
              Saving {formatINR(discountAmount)} on this order
            </AppText>
          </View>
        </View>

        <AnimatedPressable
          onPress={onRemoveCoupon}
          hapticFeedback
          accessibilityRole="button"
          accessibilityLabel="Remove coupon"
        >
          <AppText variant="captionBold" color={colors.status.error}>
            REMOVE
          </AppText>
        </AnimatedPressable>
      </View>
    );
  }

  return (
    <AnimatedPressable
      onPress={onOpenCoupons}
      hapticFeedback
      accessibilityRole="button"
      accessibilityLabel="Apply demonstration coupon"
      style={styles.card}
    >
      <View style={styles.leftRow}>
        <MaterialCommunityIcons
          name="brightness-percent"
          size={iconSizes.md}
          color={colors.brand.primary}
        />
        <View style={styles.textCol}>
          <AppText variant="subtitle">Apply Demo Coupon</AppText>
          <AppText variant="caption" color={colors.text.tertiary}>
            View available prototype student offers
          </AppText>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={iconSizes.md} color={colors.text.tertiary} />
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background.primary,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: spacing.md,
    gap: spacing.sm,
  },
  appliedCard: {
    borderColor: colors.status.success,
    backgroundColor: colors.status.successBg,
  },
  leftRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  textCol: {
    flex: 1,
    gap: spacing.xxs,
  },
});
