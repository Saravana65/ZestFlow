import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common';
import { RatingBadge } from '@/components/food';
import { LivePulseCard } from '@/components/reviews/LivePulseCard';
import { LivePulseInfoSheet } from '@/components/reviews/LivePulseInfoSheet';
import { Restaurant } from '@/models';
import { aggregateEntityReviews } from '@/services';
import { useReviewStore } from '@/stores';
import { colors, iconSizes, radius, shadows, spacing } from '@/theme';
import { formatDistanceKm, formatEtaRange, formatINR } from '@/utils';

export interface RestaurantInformationCardProps {
  restaurant: Restaurant;
}

export function RestaurantInformationCard({
  restaurant,
}: RestaurantInformationCardProps) {
  const [pulseInfoVisible, setPulseInfoVisible] = useState(false);
  const reviews = useReviewStore((s) => s.reviews);
  const livePulseAggregate = useMemo(
    () =>
      aggregateEntityReviews({
        entityId: restaurant.id,
        entityType: 'restaurant',
        reviews,
        nowMs: Date.now(),
      }),
    [restaurant.id, reviews],
  );

  const isClosed = restaurant.isAvailable === false || !restaurant.branch.isOpen;
  const etaLabel = formatEtaRange(restaurant.etaMinutesMin, restaurant.etaMinutesMax);
  const distanceLabel = formatDistanceKm(restaurant.distanceKm);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleCol}>
          <AppText variant="h2" numberOfLines={2}>
            {restaurant.name}
          </AppText>
          <AppText variant="caption" color={colors.text.tertiary} numberOfLines={1}>
            {restaurant.branch.branchName} • {distanceLabel}
          </AppText>
        </View>

        <View style={styles.ratingBox}>
          <RatingBadge
            rating={restaurant.rating}
            countLabel={restaurant.ratingCountLabel}
          />
          <AppText variant="overline" color={colors.text.tertiary}>
            DEMO RATING
          </AppText>
        </View>
      </View>

      <AppText variant="bodySmall" color={colors.text.secondary} numberOfLines={2}>
        {restaurant.cuisines.join(', ')}
      </AppText>

      <View style={styles.metaGrid}>
        <View style={styles.metaPill}>
          <Ionicons name="time-outline" size={iconSizes.sm} color={colors.brand.primary} />
          <AppText variant="captionBold">{etaLabel} (Demo)</AppText>
        </View>

        <View style={styles.metaPill}>
          <Ionicons name="wallet-outline" size={iconSizes.sm} color={colors.text.secondary} />
          <AppText variant="captionBold">{formatINR(restaurant.costForTwo)} for two</AppText>
        </View>

        {restaurant.operatingHours ? (
          <View style={styles.metaPill}>
            <Ionicons name="sunny-outline" size={iconSizes.sm} color={colors.text.secondary} />
            <AppText variant="caption">
              {restaurant.operatingHours.opensAt} – {restaurant.operatingHours.closesAt}
            </AppText>
          </View>
        ) : null}
      </View>

      <View style={styles.footerBadges}>
        {restaurant.campusDeliveryEligible ? (
          <View style={styles.campusBadge}>
            <Ionicons name="school-outline" size={iconSizes.xs} color={colors.brand.primary} />
            <AppText variant="caption" color={colors.brand.primary}>
              Campus delivery options available
            </AppText>
          </View>
        ) : null}
      </View>

      <LivePulseCard
        aggregate={livePulseAggregate}
        onPressInfo={() => setPulseInfoVisible(true)}
        onPressViewReviews={() => router.push(`/reviews/restaurant/${restaurant.id}`)}
      />

      {isClosed ? (
        <View style={styles.closedBanner}>
          <Ionicons name="alert-circle-outline" size={iconSizes.sm} color={colors.status.error} />
          <AppText variant="captionBold" color={colors.status.error}>
            Currently closed in demonstration schedule — browsing only
          </AppText>
        </View>
      ) : null}

      {pulseInfoVisible ? (
        <LivePulseInfoSheet
          visible={pulseInfoVisible}
          onClose={() => setPulseInfoVisible(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.background.primary,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: spacing.base,
    gap: spacing.sm,
    ...shadows.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleCol: {
    flex: 1,
    gap: spacing.xxs,
  },
  ratingBox: {
    alignItems: 'flex-end',
    gap: spacing.xxs,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
  },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.surface.muted,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  footerBadges: {
    gap: spacing.xs,
  },
  campusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  pulsePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  closedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.status.errorBg,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
});
