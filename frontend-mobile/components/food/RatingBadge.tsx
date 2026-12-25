import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { AppText } from '@/components/common';
import { colors, iconSizes, radius, spacing } from '@/theme';

export interface RatingBadgeProps {
  rating: number;
  countLabel?: string;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function RatingBadge({
  rating,
  countLabel,
  compact = false,
  style,
}: RatingBadgeProps) {
  const badgeColor =
    rating >= 4.0
      ? colors.status.success
      : rating >= 3.0
        ? colors.status.warning
        : colors.status.error;

  return (
    <View style={[styles.row, style]}>
      <View
        style={[
          styles.pill,
          {
            backgroundColor: badgeColor,
            paddingHorizontal: compact ? spacing.xs : spacing.sm,
            paddingVertical: spacing.xxs,
          },
        ]}
      >
        <Ionicons name="star" size={iconSizes.xs} color={colors.text.inverse} />
        <AppText variant="badge" color={colors.text.inverse}>
          {rating.toFixed(1)}
        </AppText>
      </View>
      {countLabel ? (
        <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
          ({countLabel})
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.xs,
    gap: spacing.xxs,
  },
});
