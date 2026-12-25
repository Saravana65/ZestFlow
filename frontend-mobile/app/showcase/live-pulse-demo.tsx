import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AppButton,
  AppText,
  LivePulseCard,
  ScreenContainer,
} from '@/components';
import { buildDemoReviewFixtures } from '@/data/reviewScenarios';
import {
  aggregateEntityReviews,
  calculateLivePulseScore,
  demoRepository,
} from '@/services';
import { useReviewStore } from '@/stores';
import { colors, radius, spacing } from '@/theme';

export default function LivePulseDemoShowcaseScreen() {
  const restaurants = useMemo(() => demoRepository.getRestaurants().slice(0, 5), []);
  const [selectedRestId, setSelectedRestId] = useState(restaurants[0]?.id ?? 'rest-1');
  const [hoursAdvanced, setHoursAdvanced] = useState(0);

  const fixtureReviews = useReviewStore((s) => s.fixtureReviews);
  const setFixtureReviews = useReviewStore((s) => s.setFixtureReviews);
  const clearFixtureReviews = useReviewStore((s) => s.clearFixtureReviews);

  const nowMs = Date.now() + hoursAdvanced * 3_600_000;
  const restaurant = demoRepository.getRestaurantById(selectedRestId);

  const calc = useMemo(
    () =>
      calculateLivePulseScore(
        fixtureReviews.filter((r) => r.restaurantId === selectedRestId),
        nowMs,
        { allowDemoFixtures: true },
      ),
    [fixtureReviews, nowMs, selectedRestId],
  );

  const aggregate = useMemo(
    () =>
      aggregateEntityReviews({
        entityId: selectedRestId,
        entityType: 'restaurant',
        reviews: fixtureReviews,
        nowMs,
        options: { allowDemoFixtures: true },
      }),
    [fixtureReviews, nowMs, selectedRestId],
  );

  return (
    <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <AppText variant="h3">Live-Pulse Demo Controls</AppText>
          <AppButton label="Back" variant="secondary" onPress={() => router.back()} />
        </View>

        <LivePulseCard
          aggregate={aggregate}
          onPressInfo={() => {}}
        />

        <View style={styles.card}>
          <AppText variant="subtitle">
            Simulated Clock Offset: +{hoursAdvanced}h
          </AppText>
          <View style={styles.btnRow}>
            <AppButton
              label="Load Fixtures"
              onPress={() =>
                setFixtureReviews(
                  buildDemoReviewFixtures(
                    Date.now(),
                    selectedRestId,
                    restaurant?.branch.id ?? `${selectedRestId}-branch-1`,
                  ),
                )
              }
            />
            <AppButton
              label="+12 Hours"
              variant="secondary"
              onPress={() => setHoursAdvanced((h) => h + 12)}
            />
            <AppButton
              label="Reset"
              variant="secondary"
              onPress={() => {
                clearFixtureReviews();
                setHoursAdvanced(0);
              }}
            />
          </View>
        </View>

        <View style={styles.card}>
          <AppText variant="subtitle">
            Eligible Weighted Reviews ({calc.eligibleReviews.length})
          </AppText>
          {calc.eligibleReviews.map((entry) => (
            <View key={entry.review.id} style={styles.weightRow}>
              <AppText variant="bodySmall">
                {entry.review.id} • {entry.review.overallRating}★ • age {entry.ageHours.toFixed(1)}h
              </AppText>
              <AppText variant="captionBold" color={colors.brand.primaryDark}>
                w={entry.weight.toFixed(4)}
              </AppText>
            </View>
          ))}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background.secondary,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  btnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  weightRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
