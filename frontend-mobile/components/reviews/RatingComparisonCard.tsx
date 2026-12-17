import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { LivePulseAggregate } from '@/models';
import { colors, radius, shadows, spacing } from '@/theme';

export interface RatingComparisonCardProps {
  catalogueDemoRating: number;
  catalogueCountLabel: string;
  aggregate: LivePulseAggregate;
}

export function RatingComparisonCard({
  catalogueDemoRating,
  catalogueCountLabel,
  aggregate,
}: RatingComparisonCardProps) {
  return (
    <View style={styles.card} testID="rating-comparison-card">
      <AppText variant="subtitle">Rating Sources</AppText>
      <View style={styles.grid}>
        <View style={styles.col}>
          <AppText variant="h3">{catalogueDemoRating.toFixed(1)}</AppText>
          <AppText variant="badge" color={colors.text.secondary}>
            CATALOGUE DEMO
          </AppText>
          <AppText variant="caption" color={colors.text.tertiary}>
            {catalogueCountLabel}
          </AppText>
        </View>

        <View style={styles.divider} />

        <View style={styles.col}>
          <AppText variant="h3">
            {aggregate.historicalAverage !== null
              ? aggregate.historicalAverage.toFixed(1)
              : '--'}
          </AppText>
          <AppText variant="badge" color={colors.text.secondary}>
            LOCAL HISTORY
          </AppText>
          <AppText variant="caption" color={colors.text.tertiary}>
            {aggregate.totalLocalCount} local
          </AppText>
        </View>

        <View style={styles.divider} />

        <View style={styles.col}>
          <AppText
            variant="h3"
            color={
              aggregate.livePulseScore !== null
                ? colors.status.successDark
                : colors.text.tertiary
            }
          >
            {aggregate.livePulseScore !== null
              ? aggregate.livePulseScore.toFixed(1)
              : '--'}
          </AppText>
          <AppText variant="badge" color={colors.brand.primaryDark}>
            48H LIVE-PULSE
          </AppText>
          <AppText variant="caption" color={colors.text.tertiary}>
            {aggregate.eligibleRecentCount} recent
          </AppText>
        </View>
      </View>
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
  grid: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  col: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  divider: {
    width: 1,
    height: 44,
    backgroundColor: colors.border.subtle,
  },
});
