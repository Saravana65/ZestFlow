import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { DeliveryBenefitInfo } from '@/services/restaurantPricingHelper';
import { colors, iconSizes, radius, spacing } from '@/theme';

export interface DeliveryBenefitBadgeProps {
  benefit: DeliveryBenefitInfo;
}

/**
 * Original ZestFlow benefit ribbon displayed at top-left of restaurant cards.
 * Never copies Swiggy One branding; only displays FREE DELIVERY when eligible.
 */
export function DeliveryBenefitBadge({ benefit }: DeliveryBenefitBadgeProps) {
  const bg =
    benefit.kind === 'free_delivery'
      ? 'rgba(27, 166, 114, 0.92)'
      : benefit.kind === 'campus_savings'
        ? 'rgba(36, 84, 198, 0.88)'
        : 'rgba(252, 128, 25, 0.92)';

  const iconName: keyof typeof Ionicons.glyphMap =
    benefit.kind === 'free_delivery'
      ? 'bicycle-outline'
      : benefit.kind === 'campus_savings'
        ? 'people-outline'
        : 'pricetag-outline';

  return (
    <View style={[styles.pill, { backgroundColor: bg }]} testID={`benefit-${benefit.kind}`}>
      <Ionicons name={iconName} size={iconSizes.xs} color={colors.text.inverse} />
      <AppText variant="overline" color={colors.text.inverse}>
        {benefit.label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
});
