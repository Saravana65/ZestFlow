import { useConnectionStore } from '@/stores/useConnectionStore';
import { ConnectedDiscovery } from '@/components/connected/ConnectedDiscovery';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AnimatedPressable,
  AppButton,
  AppText,
  IconButton,
  ScreenContainer,
} from '@/components';
import { demoRepository } from '@/services';
import { useSearchStore } from '@/stores';
import { colors, iconSizes, radius, shadows, spacing } from '@/theme';
import { formatINR } from '@/utils';

export default function RecentlyViewedScreen() {
  const connected = useConnectionStore(s => s.operatingMode === 'connected');
  const ids = useSearchStore(s => s.recentRestaurantIds);
  const dishes = useSearchStore(s => s.recentDishIds);
  if (connected) return <ConnectedDiscovery restaurantIds={ids} dishIds={dishes} />;
  return <DemoScreen />;
}

function DemoScreen() {
  const recentRestaurantIds = useSearchStore((s) => s.recentRestaurantIds);
  const recentDishIds = useSearchStore((s) => s.recentDishIds);
  const clearRecentlyViewed = useSearchStore((s) => s.clearRecentlyViewed);

  const restaurants = useMemo(
    () =>
      recentRestaurantIds
        .map((id) => demoRepository.getRestaurantById(id))
        .filter((r): r is NonNullable<typeof r> => Boolean(r)),
    [recentRestaurantIds],
  );

  const dishes = useMemo(
    () =>
      recentDishIds
        .map((id) => demoRepository.getFoodItemById(id))
        .filter((d): d is NonNullable<typeof d> => Boolean(d)),
    [recentDishIds],
  );

  const isEmpty = restaurants.length === 0 && dishes.length === 0;

  return (
    <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
      <View style={styles.topBar}>
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Go back"
          onPress={() => router.back()}
        />
        <AppText variant="title" style={styles.flex}>
          Recently Viewed
        </AppText>
        {!isEmpty ? (
          <AnimatedPressable onPress={clearRecentlyViewed} testID="clear-recently-viewed">
            <AppText variant="captionBold" color={colors.status.error}>
              Clear
            </AppText>
          </AnimatedPressable>
        ) : null}
      </View>

      {isEmpty ? (
        <View style={styles.emptyState} testID="recently-viewed-empty">
          <Ionicons name="time-outline" size={50} color={colors.text.tertiary} />
          <AppText variant="h3" align="center">
            No recently viewed items
          </AppText>
          <AppText variant="bodySmall" color={colors.text.secondary} align="center">
            Restaurants and dishes you open will appear here locally.
          </AppText>
          <AppButton label="Browse Food" onPress={() => router.replace('/(tabs)/food')} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {restaurants.length > 0 ? (
            <View style={styles.section}>
              <AppText variant="subtitle">Restaurants ({restaurants.length})</AppText>
              {restaurants.map((rest) => (
                <AnimatedPressable
                  key={rest.id}
                  onPress={() => router.push(`/restaurant/${rest.id}`)}
                  style={styles.card}
                >
                  <View style={styles.flex}>
                    <AppText variant="bodyMedium">{rest.name}</AppText>
                    <AppText variant="caption" color={colors.text.secondary}>
                      {rest.cuisines.slice(0, 2).join(', ')} • {rest.locality}
                    </AppText>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
                </AnimatedPressable>
              ))}
            </View>
          ) : null}

          {dishes.length > 0 ? (
            <View style={styles.section}>
              <AppText variant="subtitle">Dishes ({dishes.length})</AppText>
              {dishes.map((dish) => (
                <AnimatedPressable
                  key={dish.id}
                  onPress={() => router.push(`/dish/${dish.id}`)}
                  style={styles.card}
                >
                  <View style={styles.flex}>
                    <AppText variant="bodyMedium">{dish.name}</AppText>
                    <AppText variant="caption" color={colors.text.secondary}>
                      {formatINR(dish.price)} • {dish.restaurantName ?? ''}
                    </AppText>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
                </AnimatedPressable>
              ))}
            </View>
          ) : null}
        </ScrollView>
      )}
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
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  section: {
    gap: spacing.sm,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    ...shadows.sm,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
});
