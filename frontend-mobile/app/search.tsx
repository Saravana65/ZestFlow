import { ConnectedDiscovery } from '@/components/connected/ConnectedDiscovery';
import { useConnectionStore as useCheckoutMode } from '@/stores/useConnectionStore';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  DishSearchCard,
  FoodCategorySection,
  RestaurantSearchCard,
  SearchEmptyState,
  SearchFilterBar,
  SearchFilterSheet,
  SearchHeader,
  SearchHistory,
  SearchResultTabs,
  SearchSuggestions,
  SortBottomSheet,
  TrendingSearches,
} from '@/components';
import { DEMO_TRENDING_SEARCHES } from '@/data';
import {
  DishFilterState,
  DishSortOption,
  FoodItem,
  Restaurant,
  RestaurantFilterState,
  RestaurantSortOption,
  SearchSuggestion,
  SearchTab,
} from '@/models';
import {
  connectedCatalogueRepository,
  countActiveDishFilters,
  countActiveFilters,
  DEFAULT_DISH_FILTERS,
  DEFAULT_RESTAURANT_FILTERS,
  demoRepository,
  filterDishes,
  filterRestaurants,
  getAutocompleteSuggestions,
  searchCatalogue,
  SearchEngineResult,
  sortDishes,
  sortRestaurants,
} from '@/services';
import { useAppTheme, useResponsive, useVoiceSearch } from '@/hooks';
import {
  useConnectionStore,
  useFavoritesStore,
  useLocationStore,
  useSearchStore,
} from '@/stores';
import { colors, layout, spacing } from '@/theme';

const PAGE_SIZE = 20;

export default function SearchScreen() {
  const connected = useCheckoutMode(s=>s.operatingMode==='connected');
  
  const { q } = useLocalSearchParams<{ q?: string }>();
  if (connected) return <ConnectedDiscovery initialQuery={q} />;
  return <LegacyScreen />;
}

function LegacyScreen() {
  const { palette, isDark } = useAppTheme();
  const { isWide, contentMaxWidth } = useResponsive();
  const { q: initialParamQ } = useLocalSearchParams<{ q?: string }>();
  const {
    currentQuery,
    recentQueries,
    setCurrentQuery,
    addRecentQuery,
    removeRecentQuery,
    clearRecentQueries,
    addRecentRestaurant,
    addRecentDish,
  } = useSearchStore();

  const favoriteIdsList = useFavoritesStore((s) => s.favoriteRestaurantIds);
  const selectedLocation = useLocationStore((s) => s.selectedLocation);

  const favoriteSet = useMemo(() => new Set(favoriteIdsList), [favoriteIdsList]);
  const categories = useMemo(() => demoRepository.getDiscoveryCategories().slice(0, 12), []);

  const [inputText, setInputText] = useState(initialParamQ ?? currentQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialParamQ ?? currentQuery);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeTab, setActiveTab] = useState<SearchTab>('restaurants');

  const [restFilters, setRestFilters] = useState<RestaurantFilterState>(
    DEFAULT_RESTAURANT_FILTERS,
  );
  const [dishFilters, setDishFilters] = useState<DishFilterState>(DEFAULT_DISH_FILTERS);
  const [restSort, setRestSort] = useState<RestaurantSortOption>('relevance');
  const [dishSort, setDishSort] = useState<DishSortOption>('relevance');

  const [restPage, setRestPage] = useState(1);
  const [dishPage, setDishPage] = useState(1);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [sortSheetOpen, setSortSheetOpen] = useState(false);

  const searchVersionRef = useRef(0);

  useEffect(() => {
    if (initialParamQ && initialParamQ !== inputText) {
      setInputText(initialParamQ);
      setDebouncedQuery(initialParamQ);
      setCurrentQuery(initialParamQ);
      addRecentQuery(initialParamQ);
    }
    // Only run on initial param change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialParamQ]);

  useEffect(() => {
    searchVersionRef.current += 1;
    const version = searchVersionRef.current;

    const timer = setTimeout(() => {
      if (version === searchVersionRef.current) {
        setDebouncedQuery(inputText);
        setCurrentQuery(inputText);
        setRestPage(1);
        setDishPage(1);
      }
    }, 120);

    return () => clearTimeout(timer);
  }, [inputText, setCurrentQuery]);

  const suggestions = useMemo(() => {
    if (!showSuggestions || !inputText.trim()) return [];
    return getAutocompleteSuggestions(inputText, 8);
  }, [inputText, showSuggestions]);

  const operatingMode = useConnectionStore((s) => s.operatingMode);
  const [connectedSearch, setConnectedSearch] = useState<{
    restaurants: Restaurant[];
    dishes: FoodItem[];
  } | null>(null);

  useEffect(() => {
    if (operatingMode !== 'connected' || !debouncedQuery.trim()) {
      setConnectedSearch(null);
      return;
    }
    const controller = new AbortController();
    connectedCatalogueRepository
      .search(
        debouncedQuery.trim(),
        undefined,
        controller.signal,
      )
      .then((res) => {
        if (!controller.signal.aborted) {
          setConnectedSearch({ restaurants: res.restaurants, dishes: res.items });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setConnectedSearch({ restaurants: [], dishes: [] });
        }
      });
    return () => controller.abort();
  }, [debouncedQuery, operatingMode]);

  const rawSearchResult: SearchEngineResult = useMemo(() => {
    if (!debouncedQuery.trim()) {
      return {
        restaurants: [],
        dishes: [],
        parsedBudget: {
          rawQuery: '',
          cleanedQuery: '',
          maxPrice: null,
          dietaryHint: null,
          isBudgetQuery: false,
        },
        suggestedCorrection: null,
      };
    }

    if (operatingMode === 'connected') {
      return {
        restaurants: (connectedSearch?.restaurants ?? []).map((restaurant) => ({
          restaurant,
          score: 1,
          matchedTerms: [debouncedQuery.trim()],
          matchingDishesPreview: [],
          matchReasons: ['Connected backend match'],
        })),
        dishes: (connectedSearch?.dishes ?? []).map((item) => ({
          item,
          restaurantName: item.restaurantName ?? 'ZestFlow Backend',
          score: 1,
          matchedTerms: [debouncedQuery.trim()],
        })),
        parsedBudget: {
          rawQuery: debouncedQuery,
          cleanedQuery: debouncedQuery,
          maxPrice: null,
          dietaryHint: null,
          isBudgetQuery: false,
        },
        suggestedCorrection: null,
      };
    }

    return searchCatalogue(debouncedQuery, {
      favoriteIds: favoriteSet,
      preferredZoneId: selectedLocation?.campusId,
    });
  }, [connectedSearch, debouncedQuery, favoriteSet, operatingMode, selectedLocation?.campusId]);

  // Apply restaurant-level filters & sorting to full match set before paginating
  const filteredRestaurants = useMemo(() => {
    const base = rawSearchResult.restaurants.map((m) => m.restaurant);
    const filtered = filterRestaurants(base, restFilters, undefined, favoriteSet);
    const ordered =
      restSort === 'relevance' ? filtered : sortRestaurants(filtered, restSort);
    const matchMap = new Map(rawSearchResult.restaurants.map((m) => [m.restaurant.id, m]));
    return ordered.map((r) => matchMap.get(r.id)!);
  }, [favoriteSet, rawSearchResult.restaurants, restFilters, restSort]);

  // Apply dish-level filters & sorting to full match set before paginating
  const filteredDishes = useMemo(() => {
    const filtered = filterDishes(rawSearchResult.dishes, dishFilters);
    return dishSort === 'relevance' ? filtered : sortDishes(filtered, dishSort);
  }, [dishFilters, dishSort, rawSearchResult.dishes]);

  const pagedRestaurants = useMemo(
    () => filteredRestaurants.slice(0, restPage * PAGE_SIZE),
    [filteredRestaurants, restPage],
  );
  const pagedDishes = useMemo(
    () => filteredDishes.slice(0, dishPage * PAGE_SIZE),
    [dishPage, filteredDishes],
  );

  const commitQuery = (query: string) => {
    const trimmed = query.trim();
    setInputText(trimmed);
    setDebouncedQuery(trimmed);
    setCurrentQuery(trimmed);
    setShowSuggestions(false);
    setRestPage(1);
    setDishPage(1);
    if (trimmed) addRecentQuery(trimmed);
    Keyboard.dismiss();
  };

  const handleSelectSuggestion = (sug: SearchSuggestion) => {
    setShowSuggestions(false);
    Keyboard.dismiss();
    if (sug.type === 'restaurant' && sug.entityId) {
      addRecentQuery(sug.text);
      addRecentRestaurant(sug.entityId);
      router.push(`/restaurant/${sug.entityId}`);
      return;
    }
    if (sug.type === 'dish' && sug.entityId) {
      addRecentQuery(sug.text);
      addRecentDish(sug.entityId);
      router.push(`/dish/${sug.entityId}`);
      return;
    }
    commitQuery(sug.text);
  };

  const handleOpenRestaurant = (restaurant: Restaurant) => {
    if (debouncedQuery.trim()) addRecentQuery(debouncedQuery.trim());
    addRecentRestaurant(restaurant.id);
    router.push(`/restaurant/${restaurant.id}`);
  };

  const handleOpenDish = (item: FoodItem) => {
    if (debouncedQuery.trim()) addRecentQuery(debouncedQuery.trim());
    addRecentDish(item.id);
    router.push(`/dish/${item.id}`);
  };

  const handleResetFilters = () => {
    setRestFilters(DEFAULT_RESTAURANT_FILTERS);
    setDishFilters(DEFAULT_DISH_FILTERS);
    setRestSort('relevance');
    setDishSort('relevance');
    setRestPage(1);
    setDishPage(1);
  };

  const hasQuery = debouncedQuery.trim().length > 0;
  const activeFilterCount =
    activeTab === 'restaurants'
      ? countActiveFilters(restFilters)
      : countActiveDishFilters(dishFilters);

  const voiceSearch = useVoiceSearch((transcript) => {
    commitQuery(transcript);
  });

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safeArea, { backgroundColor: palette.background.primary }]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <SearchHeader
        value={inputText}
        onChangeText={(text) => {
          setInputText(text);
          setShowSuggestions(text.trim().length > 0);
        }}
        onBackPress={() => router.back()}
        onSubmit={() => commitQuery(inputText)}
        onVoicePress={() => {
          if (voiceSearch.status === 'listening') {
            voiceSearch.stopListening();
          } else {
            voiceSearch.startListening();
          }
        }}
        isListening={voiceSearch.status === 'listening'}
        onClear={() => {
          setInputText('');
          setDebouncedQuery('');
          setCurrentQuery('');
          setShowSuggestions(false);
          voiceSearch.clearMessage();
        }}
      />

      {voiceSearch.message ? (
        <View
          style={{
            paddingHorizontal: layout.screenHorizontal,
            paddingVertical: spacing.xs,
            backgroundColor: palette.surface.infoTint,
          }}
        >
          <AppText variant="caption" color={palette.text.secondary}>
            {voiceSearch.message}
          </AppText>
        </View>
      ) : null}

      {showSuggestions && suggestions.length > 0 ? (
        <ScrollView keyboardShouldPersistTaps="handled" style={styles.flex}>
          <SearchSuggestions
            query={inputText}
            suggestions={suggestions}
            onSelectSuggestion={handleSelectSuggestion}
          />
        </ScrollView>
      ) : !hasQuery ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.discoveryContent}
        >
          <View style={styles.padH}>
            <SearchHistory
              queries={recentQueries}
              onSelectQuery={commitQuery}
              onRemoveQuery={removeRecentQuery}
              onClearAll={clearRecentQueries}
            />
          </View>

          <View style={styles.padH}>
            <TrendingSearches
              items={DEMO_TRENDING_SEARCHES}
              onSelect={commitQuery}
            />
          </View>

          <FoodCategorySection
            title="Popular Food Categories"
            categories={categories}
            onCategoryPress={(cat) => router.push(`/category/${cat.slug}`)}
          />
        </ScrollView>
      ) : (
        <View style={styles.flex}>
          <SearchResultTabs
            activeTab={activeTab}
            restaurantCount={filteredRestaurants.length}
            dishCount={filteredDishes.length}
            onSelectTab={setActiveTab}
          />

          <View style={styles.filterBarWrap}>
            <SearchFilterBar
              activeTab={activeTab}
              restaurantFilters={restFilters}
              dishFilters={dishFilters}
              restaurantSort={restSort}
              dishSort={dishSort}
              interpretedBudgetPrice={rawSearchResult.parsedBudget.maxPrice}
              onClearBudgetHint={() =>
                commitQuery(rawSearchResult.parsedBudget.cleanedQuery)
              }
              onOpenFilterSheet={() => setFilterSheetOpen(true)}
              onOpenSortSheet={() => setSortSheetOpen(true)}
              onChangeRestaurantFilters={(next) => {
                setRestFilters(next);
                setRestPage(1);
              }}
              onChangeDishFilters={(next) => {
                setDishFilters(next);
                setDishPage(1);
              }}
              onResetAll={handleResetFilters}
            />
          </View>

          {activeTab === 'restaurants' ? (
            <FlatList
              key="restaurants-list"
              data={pagedRestaurants}
              keyExtractor={(item) => item.restaurant.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[
                styles.resultsList,
                isWide ? { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' } : undefined,
              ]}
              initialNumToRender={8}
              maxToRenderPerBatch={10}
              windowSize={5}
              onEndReached={() => {
                if (pagedRestaurants.length < filteredRestaurants.length) {
                  setRestPage((p) => p + 1);
                }
              }}
              onEndReachedThreshold={0.4}
              ListHeaderComponent={
                rawSearchResult.suggestedCorrection ? (
                  <View style={styles.correctionBanner}>
                    <AppText variant="caption" color={colors.text.secondary}>
                      Showing close matches for "{rawSearchResult.suggestedCorrection}"
                    </AppText>
                  </View>
                ) : undefined
              }
              ListEmptyComponent={
                <SearchEmptyState
                  query={debouncedQuery}
                  suggestedCorrection={rawSearchResult.suggestedCorrection}
                  hasActiveFilters={activeFilterCount > 0}
                  onApplyCorrection={commitQuery}
                  onClearFilters={handleResetFilters}
                  onResetSearch={() => commitQuery('')}
                />
              }
              renderItem={({ item }) => (
                <RestaurantSearchCard
                  match={item}
                  query={debouncedQuery}
                  onPress={handleOpenRestaurant}
                />
              )}
            />
          ) : (
            <FlatList
              key="dishes-list"
              data={pagedDishes}
              keyExtractor={(entry) => entry.item.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[
                styles.resultsList,
                isWide ? { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' } : undefined,
              ]}
              initialNumToRender={8}
              maxToRenderPerBatch={10}
              windowSize={5}
              onEndReached={() => {
                if (pagedDishes.length < filteredDishes.length) {
                  setDishPage((p) => p + 1);
                }
              }}
              onEndReachedThreshold={0.4}
              ListEmptyComponent={
                <SearchEmptyState
                  query={debouncedQuery}
                  suggestedCorrection={rawSearchResult.suggestedCorrection}
                  hasActiveFilters={activeFilterCount > 0}
                  onApplyCorrection={commitQuery}
                  onClearFilters={handleResetFilters}
                  onResetSearch={() => commitQuery('')}
                />
              }
              renderItem={({ item }) => (
                <DishSearchCard
                  match={item}
                  query={debouncedQuery}
                  onPressDish={handleOpenDish}
                  onPressRestaurant={(restId) => router.push(`/restaurant/${restId}`)}
                />
              )}
            />
          )}
        </View>
      )}

      <SearchFilterSheet
        visible={filterSheetOpen}
        activeTab={activeTab}
        restaurantFilters={restFilters}
        dishFilters={dishFilters}
        onClose={() => setFilterSheetOpen(false)}
        onApplyRestaurantFilters={(next) => {
          setRestFilters(next);
          setRestPage(1);
        }}
        onApplyDishFilters={(next) => {
          setDishFilters(next);
          setDishPage(1);
        }}
      />

      <SortBottomSheet
        visible={sortSheetOpen}
        activeTab={activeTab}
        restaurantSort={restSort}
        dishSort={dishSort}
        onClose={() => setSortSheetOpen(false)}
        onSelectRestaurantSort={(s) => {
          setRestSort(s);
          setRestPage(1);
        }}
        onSelectDishSort={(s) => {
          setDishSort(s);
          setDishPage(1);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background.secondary,
  },
  flex: {
    flex: 1,
  },
  discoveryContent: {
    paddingTop: spacing.base,
    paddingBottom: spacing.xxl,
    gap: layout.sectionGap,
  },
  padH: {
    paddingHorizontal: layout.screenHorizontal,
  },
  filterBarWrap: {
    backgroundColor: colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  resultsList: {
    padding: layout.screenHorizontal,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  correctionBanner: {
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.xs,
  },
});
