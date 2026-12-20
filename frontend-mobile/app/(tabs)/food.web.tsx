import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';

import { AppText } from '@/components';
import {
  WebRestaurantCard,
  WebShell,
  getRestaurantGridColumns,
  webTransition,
} from '@/components/web';
import { useAppTheme } from '@/hooks';
import { RestaurantFilterState, RestaurantSortOption } from '@/models';
import {
  DEFAULT_RESTAURANT_FILTERS,
  demoRepository,
  filterRestaurants,
  sortRestaurants,
} from '@/services';
import { useFavoritesStore } from '@/stores';
import { colors, radius } from '@/theme';

export default function WebFoodDiscoveryScreen() {
  const { width } = useWindowDimensions();
  const { palette } = useAppTheme();

  const favoriteIdsList = useFavoritesStore((s) => s.favoriteRestaurantIds);
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);
  const favoriteSet = useMemo(() => new Set(favoriteIdsList), [favoriteIdsList]);

  const [selectedCuisine, setSelectedCuisine] = useState<string | null>(null);
  const [pureVeg, setPureVeg] = useState(false);
  const [hasOffers, setHasOffers] = useState(false);
  const [minRating4, setMinRating4] = useState(false);
  const [sortBy, setSortBy] = useState<RestaurantSortOption>('relevance');
  const [visibleCount, setVisibleCount] = useState(20);

  const collections = useMemo(() => demoRepository.getRestaurantCollections().slice(0, 8), []);
  const cuisines = useMemo(() => demoRepository.getCuisines().slice(0, 14), []);
  const allRestaurants = useMemo(() => demoRepository.getAvailableRestaurants(), []);

  const filtered = useMemo(() => {
    const filterState: RestaurantFilterState = {
      ...DEFAULT_RESTAURANT_FILTERS,
      cuisines: selectedCuisine ? [selectedCuisine] : [],
      pureVegOnly: pureVeg,
      hasOffersOnly: hasOffers,
      minRating: minRating4 ? 4.0 : null,
    };
    return sortRestaurants(filterRestaurants(allRestaurants, filterState), sortBy);
  }, [allRestaurants, selectedCuisine, pureVeg, hasOffers, minRating4, sortBy]);

  const gridColumns = getRestaurantGridColumns(width);
  const cardWidthPercent =
    gridColumns === 4
      ? '23.4%'
      : gridColumns === 3
        ? '31.8%'
        : gridColumns === 2
          ? '48.5%'
          : '100%';

  return (
    <WebShell>
      {/* Header */}
      <View style={styles.pageHeader}>
        <AppText variant="h1" color={palette.text.primary} style={styles.pageTitle}>
          Food &amp; Offers around Campus
        </AppText>
        <AppText variant="body" color={palette.text.secondary}>
          Curated collections, student meal combos, and top-rated kitchens
        </AppText>
      </View>

      {/* Curated Collections */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.collectionsScroll}
      >
        {collections.map((col) => (
          <Pressable
            key={col.id}
            accessibilityRole="button"
            onPress={() => router.push(`/collection/${col.id}`)}
            style={[
              styles.collectionCard,
              {
                backgroundColor: palette.surface.card,
                borderColor: palette.border.subtle,
              },
              webTransition('transform, border-color', 160),
            ]}
          >
            <View style={[styles.collectionThumb, { backgroundColor: colors.brand.primaryTint }]}>
              <Ionicons name="restaurant" size={22} color={colors.brand.primary} />
            </View>
            <View style={styles.collectionInfo}>
              <AppText variant="captionBold" color={palette.text.primary} numberOfLines={1} style={styles.bold}>
                {col.title}
              </AppText>
              <AppText variant="caption" color={palette.text.secondary} numberOfLines={1}>
                {col.subtitle}
              </AppText>
            </View>
          </Pressable>
        ))}
      </ScrollView>

      {/* Cuisine Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => setSelectedCuisine(null)}
          style={[
            styles.chip,
            {
              backgroundColor: selectedCuisine === null ? colors.brand.secondary : palette.surface.card,
              borderColor: selectedCuisine === null ? colors.brand.secondary : palette.border.default,
            },
          ]}
        >
          <AppText
            variant="captionBold"
            color={selectedCuisine === null ? colors.text.inverse : palette.text.primary}
          >
            All Cuisines
          </AppText>
        </Pressable>
        {cuisines.map((c) => {
          const active = selectedCuisine === c.name;
          return (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              onPress={() => setSelectedCuisine(active ? null : c.name)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.brand.secondary : palette.surface.card,
                  borderColor: active ? colors.brand.secondary : palette.border.default,
                },
              ]}
            >
              <AppText variant="captionBold" color={active ? colors.text.inverse : palette.text.primary}>
                {c.name}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Secondary Toggle Bar */}
      <View style={styles.toggleBar}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setHasOffers((v) => !v)}
          style={[
            styles.chip,
            {
              backgroundColor: hasOffers ? colors.brand.primaryTint : palette.surface.card,
              borderColor: hasOffers ? colors.brand.primary : palette.border.default,
            },
          ]}
        >
          <AppText variant="captionBold" color={hasOffers ? colors.brand.primaryDark : palette.text.primary}>
            Great Offers
          </AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setPureVeg((v) => !v)}
          style={[
            styles.chip,
            {
              backgroundColor: pureVeg ? colors.status.successBg : palette.surface.card,
              borderColor: pureVeg ? colors.status.success : palette.border.default,
            },
          ]}
        >
          <AppText variant="captionBold" color={pureVeg ? colors.status.successDark : palette.text.primary}>
            Pure Veg
          </AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setMinRating4((v) => !v)}
          style={[
            styles.chip,
            {
              backgroundColor: minRating4 ? colors.brand.primaryTint : palette.surface.card,
              borderColor: minRating4 ? colors.brand.primary : palette.border.default,
            },
          ]}
        >
          <AppText variant="captionBold" color={minRating4 ? colors.brand.primaryDark : palette.text.primary}>
            Ratings 4.0+
          </AppText>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setSortBy((s) => (s === 'rating' ? 'relevance' : 'rating'))}
          style={[
            styles.chip,
            {
              backgroundColor: sortBy === 'rating' ? colors.brand.primaryTint : palette.surface.card,
              borderColor: sortBy === 'rating' ? colors.brand.primary : palette.border.default,
            },
          ]}
        >
          <AppText variant="captionBold" color={sortBy === 'rating' ? colors.brand.primaryDark : palette.text.primary}>
            Sort: Top Rated
          </AppText>
        </Pressable>
      </View>

      {/* Grid */}
      <View style={styles.gridWrap}>
        {filtered.slice(0, visibleCount).map((rest) => (
          <View key={rest.id} style={{ width: cardWidthPercent }}>
            <WebRestaurantCard
              restaurant={rest}
              isFavorite={favoriteSet.has(rest.id)}
              onPress={() => router.push(`/restaurant/${rest.id}`)}
              onToggleFavorite={() => toggleFavorite(rest.id)}
            />
          </View>
        ))}
      </View>

      {visibleCount < filtered.length ? (
        <View style={styles.loadMoreRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setVisibleCount((n) => n + 20)}
            style={[
              styles.loadMoreBtn,
              { borderColor: palette.border.strong, backgroundColor: palette.surface.card },
            ]}
          >
            <AppText variant="captionBold" color={palette.text.primary} style={styles.bold}>
              Load more ({filtered.length - visibleCount} remaining)
            </AppText>
            <Ionicons name="chevron-down" size={16} color={palette.text.primary} />
          </Pressable>
        </View>
      ) : null}
    </WebShell>
  );
}

const styles = StyleSheet.create({
  pageHeader: {
    gap: 4,
    marginBottom: 20,
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  collectionsScroll: {
    gap: 14,
    paddingBottom: 20,
  },
  collectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    width: 250,
  },
  collectionThumb: {
    width: 56,
    height: 56,
  },
  collectionInfo: {
    flex: 1,
    gap: 2,
  },
  bold: {
    fontWeight: '700',
  },
  filterRow: {
    gap: 10,
    paddingBottom: 14,
  },
  toggleBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 22,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 20,
  },
  loadMoreRow: {
    alignItems: 'center',
    marginTop: 28,
  },
  loadMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
});
