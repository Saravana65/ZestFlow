import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { colors, radius, spacing } from '@/theme';

export interface CouponAppliedBadgeProps {
  code: string;
  testID?: string;
}

export function CouponAppliedBadge({
  code,
  testID = 'coupon-applied-badge',
}: CouponAppliedBadgeProps) {
  return (
    <View style={styles.badge} testID={testID}>
      <Ionicons name="checkmark-circle" size={14} color={colors.status.successDark} />
      <AppText variant="badge" color={colors.status.successDark}>
        {code} APPLIED
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.xs,
    backgroundColor: colors.status.successBg,
    alignSelf: 'flex-start',
  },
});
