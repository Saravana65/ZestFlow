import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText, SectionHeader } from '@/components/common';
import { FoodImage } from '@/components/food';
import { MaskedEdgeContainer } from '@/components/motion';
import { useAppTheme } from '@/hooks';
import { demoRepository } from '@/services';
import { useSearchStore } from '@/stores';
import { getConcentricRadius, layout, radius, spacing } from '@/theme';
import { formatINR } from '@/utils';

/**
 * Displays real locally recorded recently viewed restaurants & dishes.
 * Never fabricates browsing history; hides cleanly when empty.
 */
export function RecentlyViewedHomeSection() {
  const { palette, getCardDepthStyle } = useAppTheme();
  const recentRestaurantIds = useSearchStore((s) => s.recentRestaurantIds);
  const recentDishIds = useSearchStore((s) => s.recentDishIds);
  const clearRecentlyViewed = useSearchStore((s) => s.clearRecentlyViewed);

  const entries = useMemo(() => {
    const restCards = recentRestaurantIds
      .map((id) => demoRepository.getRestaurantById(id))
      .filter((r): r is NonNullable<typeof r> => Boolean(r))
      .slice(0, 5)
      .map((r) => ({
        key: `r-${r.id}`,
        title: r.name,
        subtitle: `${r.rating.toFixed(1)} ★ • ${r.locality ?? r.branch.branchName}`,
        imageUrl: r.imageUrl,
        route: `/restaurant/${r.id}` as const,
      }));

    const dishCards = recentDishIds
      .map((id) => demoRepository.getFoodItemById(id))
      .filter((d): d is NonNullable<typeof d> => Boolean(d))
      .slice(0, 5)
      .map((d) => ({
        key: `d-${d.id}`,
        title: d.name,
        subtitle: `${formatINR(d.price)} • ${d.restaurantName ?? 'Menu Item'}`,
        imageUrl: d.imageUrl,
        route: `/dish/${d.id}` as const,
      }));

    return [...dishCards, ...restCards].slice(0, 8);
  }, [recentDishIds, recentRestaurantIds]);

  if (entries.length === 0) return null;

  const innerR = getConcentricRadius(radius.lg, 6);

  return (
    <View style={styles.wrapper} testID="recently-viewed-home-section">
      <View style={styles.headerPad}>
        <SectionHeader
          title="Recently Viewed"
          subtitle="Pick up where you left off"
          actionLabel="Clear"
          onActionPress={clearRecentlyViewed}
        />
      </View>

      <MaskedEdgeContainer fadeWidth={18}>
        <FlatList
          data={entries}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <AnimatedPressable
              onPress={() => router.push(item.route)}
              hapticFeedback
              style={[
                styles.card,
                getCardDepthStyle('card'),
                {
                  backgroundColor: palette.surface.card,
                  borderColor: palette.border.subtle,
                },
              ]}
            >
              <FoodImage
                uri={item.imageUrl}
                aspectRatio={1.35}
                borderRadius={innerR}
                accessibilityLabel={item.title}
              />
              <AppText variant="captionBold" color={palette.text.primary} numberOfLines={1}>
                {item.title}
              </AppText>
              <AppText variant="caption" color={palette.text.tertiary} numberOfLines={1}>
                {item.subtitle}
              </AppText>
            </AnimatedPressable>
          )}
        />
      </MaskedEdgeContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm,
  },
  headerPad: {
    paddingHorizontal: layout.screenHorizontal,
  },
  listContent: {
    paddingHorizontal: layout.screenHorizontal,
    gap: spacing.sm,
  },
  card: {
    width: 148,
    padding: 6,
    borderRadius: radius.lg,
    gap: 4,
  },
});
