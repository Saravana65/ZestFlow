import { Ionicons } from '@expo/vector-icons';
import { Redirect as ConnectedRedirect, router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import { AppText, FoodImage } from '@/components';
import {
  WebRestaurantCard,
  WebShell,
  getRestaurantGridColumns,
  webLayout,
  webShadows,
  webTransition,
} from '@/components/web';
import { DEMO_TRENDING_SEARCHES } from '@/data';
import { useAppTheme } from '@/hooks';
import { SearchTab } from '@/models';
import { demoRepository, searchCatalogue } from '@/services';
import {
  useConnectionStore,
  useFavoritesStore,
  useLocationStore,
  useSearchStore,
} from '@/stores';
import { colors, radius } from '@/theme';

export default function WebSearchScreen() {
  const connected = useConnectionStore((s) => s.operatingMode === 'connected');
  if (connected) return <ConnectedRedirect href="/connected?screen=shop" />;
  return <WebSearchContent />;
}

function WebSearchContent() {
  const { width } = useWindowDimensions();
  const { palette } = useAppTheme();
  const { q: initialParamQ } = useLocalSearchParams<{ q?: string }>();

  const {
    currentQuery,
    recentQueries,
    setCurrentQuery,
    addRecentQuery,
    removeRecentQuery,
    clearRecentQueries,
  } = useSearchStore();
  const favoriteIdsList = useFavoritesStore((s) => s.favoriteRestaurantIds);
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);

  const favoriteSet = useMemo(() => new Set(favoriteIdsList), [favoriteIdsList]);
  const categories = useMemo(() => demoRepository.getDiscoveryCategories().slice(0, 12), []);

  const [inputText, setInputText] = useState(initialParamQ ?? currentQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialParamQ ?? currentQuery);
  const [activeTab, setActiveTab] = useState<SearchTab>('restaurants');
  const [vegOnly, setVegOnly] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(inputText);
      setCurrentQuery(inputText);
    }, 180);
    return () => clearTimeout(timer);
  }, [inputText, setCurrentQuery]);

  const result = useMemo(
    () =>
      searchCatalogue(debouncedQuery, {
        favoriteIds: favoriteSet,
        preferredZoneId: selectedLocation?.campusId,
      }),
    [debouncedQuery, favoriteSet, selectedLocation?.campusId],
  );

  const restaurants = useMemo(() => {
    const list = result.restaurants.map((m) => m.restaurant);
    return vegOnly ? list.filter((r) => r.isVegOnly) : list;
  }, [result.restaurants, vegOnly]);

  const dishes = useMemo(() => {
    const list = result.dishes;
    return vegOnly ? list.filter((d) => d.item.dietaryType === 'veg') : list;
  }, [result.dishes, vegOnly]);

  const hasQuery = debouncedQuery.trim().length > 0;
  const gridColumns = Math.min(getRestaurantGridColumns(width), 3);
  const cardWidthPercent =
    gridColumns === 3 ? '31.8%' : gridColumns === 2 ? '48.5%' : '100%';

  const submitQuery = (q: string) => {
    const trimmed = q.trim();
    setInputText(trimmed);
    setDebouncedQuery(trimmed);
    if (trimmed) addRecentQuery(trimmed);
  };

  return (
    <WebShell maxWidth={webLayout.maxWidthNarrow}>
      {/* Prominent Swiggy-style Search Bar */}
      <View
        style={[
          styles.searchBar,
          {
            backgroundColor: palette.surface.card,
            borderColor: palette.border.default,
          },
          webShadows.card,
        ]}
      >
        <Ionicons name="search" size={20} color={palette.text.secondary} />
        <TextInput
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={() => submitQuery(inputText)}
          placeholder="Search for restaurants and food (e.g. Biryani, Pizza, under ₹150)"
          placeholderTextColor={palette.text.tertiary}
          autoFocus
          returnKeyType="search"
          style={[styles.searchInput, { color: palette.text.primary }]}
        />
        {inputText.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            onPress={() => {
              setInputText('');
              setDebouncedQuery('');
            }}
            style={styles.clearBtn}
          >
            <Ionicons name="close-circle" size={20} color={palette.text.tertiary} />
          </Pressable>
        ) : null}
      </View>

      {!hasQuery ? (
        <View style={styles.discoveryWrap}>
          {/* Recent Searches */}
          {recentQueries.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionRow}>
                <AppText variant="h3" color={palette.text.primary} style={styles.bold}>
                  Recent Searches
                </AppText>
                <Pressable accessibilityRole="button" onPress={clearRecentQueries}>
                  <AppText variant="captionBold" color={colors.brand.primary}>
                    Clear all
                  </AppText>
                </Pressable>
              </View>
              <View style={styles.chipWrap}>
                {recentQueries.map((q) => (
                  <View
                    key={q}
                    style={[
                      styles.recentChip,
                      { backgroundColor: palette.surface.card, borderColor: palette.border.default },
                    ]}
                  >
                    <Pressable onPress={() => submitQuery(q)} style={styles.recentChipLabel}>
                      <Ionicons name="time-outline" size={14} color={palette.text.tertiary} />
                      <AppText variant="bodySmall" color={palette.text.primary}>
                        {q}
                      </AppText>
                    </Pressable>
                    <Pressable onPress={() => removeRecentQuery(q)}>
                      <Ionicons name="close" size={14} color={palette.text.tertiary} />
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {/* Trending Searches */}
          <View style={styles.section}>
            <AppText variant="h3" color={palette.text.primary} style={styles.bold}>
              Trending on Campus
            </AppText>
            <View style={styles.chipWrap}>
              {DEMO_TRENDING_SEARCHES.slice(0, 8).map((term) => (
                <Pressable
                  key={term.id}
                  accessibilityRole="button"
                  onPress={() => submitQuery(term.query)}
                  style={[
                    styles.trendingChip,
                    { backgroundColor: colors.brand.primaryTint, borderColor: colors.brand.primaryTintStrong },
                  ]}
                >
                  <Ionicons name="trending-up" size={14} color={colors.brand.primary} />
                  <AppText variant="captionBold" color={colors.brand.primaryDark}>
                    {term.label}
                  </AppText>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Popular Cuisines */}
          <View style={styles.section}>
            <AppText variant="h3" color={palette.text.primary} style={styles.bold}>
              Popular Cuisines
            </AppText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.cuisineRow}
            >
              {categories.map((cat) => (
                <Pressable
                  key={cat.id}
                  accessibilityRole="button"
                  onPress={() => submitQuery(cat.name)}
                  style={styles.cuisineItem}
                >
                  <View style={styles.cuisineAvatar}>
                    <FoodImage uri={cat.imageUrl ?? ''} aspectRatio={1} borderRadius={999} />
                  </View>
                  <AppText variant="caption" color={palette.text.primary} numberOfLines={1}>
                    {cat.name}
                  </AppText>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      ) : (
        <View style={styles.resultsWrap}>
          {/* Tabs & Veg Toggle */}
          <View style={styles.tabsRow}>
            <View style={styles.tabGroup}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setActiveTab('restaurants')}
                style={[
                  styles.tabPill,
                  {
                    backgroundColor:
                      activeTab === 'restaurants' ? colors.brand.secondary : palette.surface.card,
                    borderColor:
                      activeTab === 'restaurants' ? colors.brand.secondary : palette.border.default,
                  },
                ]}
              >
                <AppText
                  variant="captionBold"
                  color={activeTab === 'restaurants' ? colors.text.inverse : palette.text.primary}
                >
                  Restaurants ({restaurants.length})
                </AppText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setActiveTab('dishes')}
                style={[
                  styles.tabPill,
                  {
                    backgroundColor:
                      activeTab === 'dishes' ? colors.brand.secondary : palette.surface.card,
                    borderColor:
                      activeTab === 'dishes' ? colors.brand.secondary : palette.border.default,
                  },
                ]}
              >
                <AppText
                  variant="captionBold"
                  color={activeTab === 'dishes' ? colors.text.inverse : palette.text.primary}
                >
                  Dishes ({dishes.length})
                </AppText>
              </Pressable>
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => setVegOnly((v) => !v)}
              style={[
                styles.tabPill,
                {
                  backgroundColor: vegOnly ? colors.status.successBg : palette.surface.card,
                  borderColor: vegOnly ? colors.status.success : palette.border.default,
                },
              ]}
            >
              <AppText
                variant="captionBold"
                color={vegOnly ? colors.status.successDark : palette.text.primary}
              >
                Pure Veg
              </AppText>
            </Pressable>
          </View>

          {result.suggestedCorrection ? (
            <Pressable
              onPress={() => submitQuery(result.suggestedCorrection!)}
              style={styles.correctionBanner}
            >
              <AppText variant="bodySmall" color={palette.text.secondary}>
                Showing results for{' '}
                <AppText variant="captionBold" color={colors.brand.primary}>
                  {result.suggestedCorrection}
                </AppText>
              </AppText>
            </Pressable>
          ) : null}

          {activeTab === 'restaurants' ? (
            restaurants.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="restaurant-outline" size={40} color={palette.text.tertiary} />
                <AppText variant="h3" color={palette.text.primary}>
                  No restaurants matched &quot;{debouncedQuery}&quot;
                </AppText>
                <AppText variant="bodySmall" color={palette.text.secondary}>
                  Try searching for Biryani, Pizza, Dosa, or switch to the Dishes tab.
                </AppText>
              </View>
            ) : (
              <View style={styles.gridWrap}>
                {restaurants.slice(0, 24).map((rest) => (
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
            )
          ) : dishes.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="fast-food-outline" size={40} color={palette.text.tertiary} />
              <AppText variant="h3" color={palette.text.primary}>
                No dishes matched &quot;{debouncedQuery}&quot;
              </AppText>
            </View>
          ) : (
            <View style={styles.dishGrid}>
              {dishes.slice(0, 30).map((match) => (
                <Pressable
                  key={match.item.id}
                  accessibilityRole="button"
                  onPress={() => {
                    if (match.restaurant) router.push(`/restaurant/${match.restaurant.id}`);
                  }}
                  style={[
                    styles.dishCard,
                    {
                      backgroundColor: palette.surface.card,
                      borderColor: palette.border.subtle,
                      width: width >= 720 ? '48.8%' : '100%',
                    },
                    webTransition('transform, border-color', 160),
                    webShadows.card,
                  ]}
                >
                  <View style={styles.dishCardLeft}>
                    <AppText variant="caption" color={palette.text.tertiary} numberOfLines={1}>
                      By {match.restaurant?.name ?? 'Campus Kitchen'} •{' '}
                      {match.restaurant?.etaMinutesMin ?? 25} mins
                    </AppText>
                    <AppText variant="body" color={palette.text.primary} style={styles.bold} numberOfLines={1}>
                      {match.item.name}
                    </AppText>
                    <AppText variant="captionBold" color={palette.text.primary}>
                      ₹{match.item.price}
                    </AppText>
                    <AppText variant="caption" color={palette.text.secondary} numberOfLines={2}>
                      {match.item.description}
                    </AppText>
                  </View>
                  <View style={styles.dishCardRight}>
                    <FoodImage uri={match.item.imageUrl} aspectRatio={1} borderRadius={radius.md} />
                    <View style={styles.viewMenuPill}>
                      <AppText variant="badge" color={colors.status.success} style={styles.bold}>
                        OPEN MENU
                      </AppText>
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}
    </WebShell>
  );
}

const styles = StyleSheet.create({
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
    marginBottom: 24,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 6,
    // @ts-expect-error web outline
    outlineStyle: 'none',
  },
  clearBtn: {
    padding: 4,
  },
  discoveryWrap: {
    gap: 28,
  },
  section: {
    gap: 14,
  },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bold: {
    fontWeight: '700',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  recentChipLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  trendingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  cuisineRow: {
    gap: 18,
    paddingVertical: 4,
  },
  cuisineItem: {
    width: 82,
    alignItems: 'center',
    gap: 6,
  },
  cuisineAvatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    overflow: 'hidden',
  },
  resultsWrap: {
    gap: 20,
  },
  tabsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  tabGroup: {
    flexDirection: 'row',
    gap: 10,
  },
  tabPill: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  correctionBanner: {
    paddingVertical: 4,
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 20,
  },
  dishGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  dishCard: {
    flexDirection: 'row',
    padding: 14,
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: 14,
    alignItems: 'center',
  },
  dishCardLeft: {
    flex: 1,
    gap: 4,
  },
  dishCardRight: {
    width: 96,
    alignItems: 'center',
    gap: 6,
  },
  viewMenuPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.status.success,
    backgroundColor: '#FFFFFF',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 56,
    gap: 10,
  },
});
