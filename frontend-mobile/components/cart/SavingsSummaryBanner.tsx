import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { AnimatedNumber } from '@/components/motion';
import { colors, radius, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface SavingsSummaryBannerProps {
  couponSavings: number;
  poolingSavings: number;
  testID?: string;
}

export function SavingsSummaryBanner({
  couponSavings,
  poolingSavings,
  testID = 'savings-summary-banner',
}: SavingsSummaryBannerProps) {
  const totalSavings = Math.max(0, couponSavings) + Math.max(0, poolingSavings);
  if (totalSavings <= 0) return null;

  const parts: string[] = [];
  if (couponSavings > 0) parts.push(`Coupon ${formatINR(couponSavings)}`);
  if (poolingSavings > 0) parts.push(`Campus Pool ${formatINR(poolingSavings)}`);

  return (
    <View style={styles.banner} testID={testID}>
      <Ionicons name="pricetag" size={16} color={colors.status.successDark} />
      <View style={styles.textCol}>
        <View style={styles.headlineRow}>
          <AppText variant="captionBold" color={colors.status.successDark}>
            You're saving{' '}
          </AppText>
          <AnimatedNumber
            value={totalSavings}
            formatter={formatINR}
            variant="captionBold"
            color={colors.status.successDark}
          />
          <AppText variant="captionBold" color={colors.status.successDark}>
            {' '}on this order!
          </AppText>
        </View>
        {parts.length > 0 ? (
          <AppText variant="caption" color={colors.text.secondary}>
            {parts.join(' • ')}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.status.successBg,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.status.success,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  headlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
});
