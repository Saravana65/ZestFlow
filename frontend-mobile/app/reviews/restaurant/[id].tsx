import { useConnectionStore } from '@/stores/useConnectionStore';
import { ConnectedFlow } from '@/components/connected/ConnectedFlow';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AnimatedPressable,
  AppText,
  IconButton,
  KitchenQualityBreakdown,
  RatingComparisonCard,
  ReviewList,
  ScreenContainer,
} from '@/components';
import {
  aggregateEntityReviews,
  demoRepository,
  isReviewEligibleForLivePulse,
} from '@/services';
import { useReviewStore } from '@/stores';
import { colors, iconSizes, radius, spacing } from '@/theme';

type ReviewFilter = '48h' | 'all' | 'highest' | 'lowest';

export default function RestaurantReviewsScreen() {
  const connected = useConnectionStore(s => s.operatingMode === 'connected');
  const { id } = useLocalSearchParams<{id: string}>();
  if (connected) return <ConnectedFlow initialPage="menu" restaurant={id} />;
  return <DemoScreen />;
}

function DemoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [filter, setFilter] = useState<ReviewFilter>('48h');
  const reviews = useReviewStore((s) => s.reviews);

  const restaurant = useMemo(
    () => (id ? demoRepository.getRestaurantById(id) : undefined),
    [id],
  );

  const nowMs = Date.now();
  const aggregate = useMemo(
    () =>
      aggregateEntityReviews({
        entityId: id ?? '',
        entityType: 'restaurant',
        reviews,
        nowMs,
      }),
    [id, nowMs, reviews],
  );

  const filteredReviews = useMemo(() => {
    const base = reviews.filter(
      (r) => r.restaurantId === id && r.reviewType === 'RESTAURANT',
    );
    if (filter === '48h') {
      return base.filter((r) => isReviewEligibleForLivePulse(r, nowMs));
    }
    if (filter === 'highest') {
      return [...base].sort((a, b) => b.overallRating - a.overallRating);
    }
    if (filter === 'lowest') {
      return [...base].sort((a, b) => a.overallRating - b.overallRating);
    }
    return base;
  }, [filter, id, nowMs, reviews]);

  return (
    <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
      <View style={styles.topBar}>
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Go back"
          onPress={() => router.back()}
        />
        <View style={styles.flex}>
          <AppText variant="title" numberOfLines={1}>
            {restaurant?.name ?? 'Restaurant Reviews'}
          </AppText>
          <AppText variant="caption" color={colors.text.secondary}>
            Live-Pulse & Local Verified Simulation Reviews
          </AppText>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {restaurant ? (
          <RatingComparisonCard
            catalogueDemoRating={restaurant.rating}
            catalogueCountLabel={restaurant.ratingCountLabel}
            aggregate={aggregate}
          />
        ) : null}

        <KitchenQualityBreakdown aggregate={aggregate} />

        <View style={styles.filterRow}>
          {(
            [
              ['48h', 'Last 48 hours'],
              ['all', 'All local'],
              ['highest', 'Highest'],
              ['lowest', 'Lowest'],
            ] as const
          ).map(([key, label]) => {
            const active = filter === key;
            return (
              <AnimatedPressable
                key={key}
                onPress={() => setFilter(key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <AppText
                  variant="captionBold"
                  color={active ? colors.text.inverse : colors.text.secondary}
                >
                  {label}
                </AppText>
              </AnimatedPressable>
            );
          })}
        </View>

        <ReviewList reviews={filteredReviews} />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background.secondary,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surface.card,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  chipActive: {
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
  },
});
