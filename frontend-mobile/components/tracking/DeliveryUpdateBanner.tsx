import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { colors, radius, spacing } from '@/theme';

export interface DeliveryUpdateBannerProps {
  message: string;
  freshnessAtRisk?: boolean;
  freshnessExposureMinutes?: number;
  freshnessLimitMinutes?: number;
}

export function DeliveryUpdateBanner({
  message,
  freshnessAtRisk = false,
  freshnessExposureMinutes,
  freshnessLimitMinutes,
}: DeliveryUpdateBannerProps) {
  return (
    <View style={styles.stack}>
      <View style={styles.banner} testID="delivery-update-banner">
        <Ionicons name="notifications-outline" size={18} color={colors.brand.primaryDark} />
        <AppText variant="bodySmall" color={colors.text.primary} style={styles.text}>
          {message}
        </AppText>
      </View>

      {freshnessAtRisk ? (
        <View style={styles.freshnessWarn} testID="freshness-risk-banner">
          <Ionicons name="warning-outline" size={18} color={colors.brand.gold} />
          <AppText variant="caption" color={colors.text.primary} style={styles.text}>
            Freshness notice: post-preparation transit ({freshnessExposureMinutes ?? '--'} mins) may exceed the optimal {freshnessLimitMinutes ?? '--'}-min window.
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: spacing.xs,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.brand.primaryTint,
    borderWidth: 1,
    borderColor: colors.brand.primaryTintStrong,
  },
  freshnessWarn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.brand.goldTint,
    borderWidth: 1,
    borderColor: colors.brand.gold,
  },
  text: {
    flex: 1,
  },
});
