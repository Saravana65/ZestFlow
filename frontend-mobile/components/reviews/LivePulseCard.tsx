import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import { LivePulseAggregate } from '@/models';
import { colors, radius, shadows, spacing } from '@/theme';

export interface LivePulseCardProps {
  aggregate: LivePulseAggregate;
  onPressInfo: () => void;
  onPressViewReviews?: () => void;
}

export function LivePulseCard({
  aggregate,
  onPressInfo,
  onPressViewReviews,
}: LivePulseCardProps) {
  const { light } = useHaptics();

  const hasScore = aggregate.livePulseScore !== null;
  const formattedScore = hasScore ? aggregate.livePulseScore!.toFixed(1) : '--';

  const confidenceLabel =
    aggregate.confidenceState === 'NO_RECENT_DATA'
      ? 'Not enough recent reviews'
      : aggregate.confidenceState === 'LIMITED_RECENT_DATA'
        ? `Based on limited recent feedback (${aggregate.eligibleRecentCount} ${aggregate.eligibleRecentCount === 1 ? 'review' : 'reviews'})`
        : `Based on ${aggregate.eligibleRecentCount} eligible recent reviews`;

  return (
    <View style={styles.card} testID="live-pulse-card">
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="pulse" size={18} color={colors.brand.primary} />
          <AppText variant="subtitle">Live-Pulse</AppText>
          <View style={styles.windowPill}>
            <AppText variant="badge" color={colors.brand.primaryDark}>
              Last 48 hours
            </AppText>
          </View>
        </View>

        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel="About Live-Pulse"
          hitSlop={8}
          onPress={() => {
            light();
            onPressInfo();
          }}
          testID="live-pulse-info-button"
        >
          <Ionicons name="information-circle-outline" size={20} color={colors.text.secondary} />
        </AnimatedPressable>
      </View>

      {hasScore ? (
        <View style={styles.scoreRow}>
          <AppText variant="h2" color={colors.status.successDark}>
            {formattedScore} / 5
          </AppText>
          <View style={styles.metaCol}>
            <AppText variant="captionBold" color={colors.text.primary}>
              Recent kitchen feedback
            </AppText>
            <AppText variant="caption" color={colors.text.secondary}>
              {confidenceLabel}
            </AppText>
          </View>
        </View>
      ) : (
        <AppText variant="bodySmall" color={colors.text.secondary}>
          Not enough recent reviews in the last 48 hours.
        </AppText>
      )}

      {aggregate.topTags.length > 0 ? (
        <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
          {aggregate.topTags
            .slice(0, 3)
            .map((t) => t.label)
            .join(' · ')}
        </AppText>
      ) : null}

      {onPressViewReviews ? (
        <AnimatedPressable
          accessibilityRole="button"
          onPress={() => {
            light();
            onPressViewReviews();
          }}
          style={styles.linkBtn}
          testID="live-pulse-view-reviews-button"
        >
          <AppText variant="captionBold" color={colors.brand.primary}>
            View recent reviews
          </AppText>
          <Ionicons name="chevron-forward" size={14} color={colors.brand.primary} />
        </AnimatedPressable>
      ) : null}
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
    gap: spacing.sm,
    ...shadows.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  windowPill: {
    backgroundColor: colors.brand.primaryTint,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  metaCol: {
    flex: 1,
    gap: 2,
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 2,
    marginTop: 2,
  },
});
