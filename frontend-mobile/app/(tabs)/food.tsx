import { ConnectedDiscovery } from '@/components/connected/ConnectedDiscovery';
import { useConnectionStore } from '@/stores/useConnectionStore';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  FadeSweep,
  FoodCategorySection,
  FoodCollectionCard,
  FoodDiscoveryHeader,
  MaskedEdgeContainer,
  PromotionCarousel,
  RestaurantFilterBar,
  RestaurantFilterSheet,
  RestaurantResultsList,
  SectionHeader,
  StudentMealCollectionSection,
} from '@/components';
import { DEMO_DATA_DISCLAIMER } from '@/data';
import { useAppTheme, useResponsive } from '@/hooks';
import { RestaurantFilterState, RestaurantSortOption } from '@/models';
import {
  DEFAULT_RESTAURANT_FILTERS,
  demoRepository,
  filterRestaurants,
  sortRestaurants,
} from '@/services';
import { colors, layout, spacing } from '@/theme';

export default function FoodDiscoveryScreen() {
  const connected = useConnectionStore(state => state.operatingMode === 'connected');
  return connected ? <ConnectedDiscovery discovery /> : <DemoFoodScreen />;
}

function DemoFoodScreen() {
  const { palette, isDark } = useAppTheme();
  const { isWide, contentMaxWidth } = useResponsive();
  const [isFocused, setIsFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );

  const [filters, setFilters] = useState<RestaurantFilterState>(DEFAULT_RESTAURANT_FILTERS);
  const [sortBy, setSortBy] = useState<RestaurantSortOption>('relevance');
  const [page, setPage] = useState(1);
  const [sheetVisible, setSheetVisible] = useState(false);

  const allRestaurants = useMemo(() => demoRepository.getRestaurants(), []);
  const promotions = useMemo(() => demoRepository.getPromotions(), []);
  const categories = useMemo(() => demoRepository.getDiscoveryCategories(), []);
  const collections = useMemo(() => demoRepository.getRestaurantCollections(), []);
  const studentCollections = useMemo(() => demoRepository.getStudentMealCollections(), []);
  const dishes = useMemo(() => demoRepository.getPopularDishes(16), []);

  const filteredRestaurants = useMemo(() => {
    const filtered = filterRestaurants(allRestaurants, filters);
    return sortRestaurants(filtered, sortBy);
  }, [allRestaurants, filters, sortBy]);

  const paginated = useMemo(
    () => demoRepository.getRestaurantsPaginated(filteredRestaurants, page, 20),
    [filteredRestaurants, page],
  );

  const handleReset = () => {
    setFilters(DEFAULT_RESTAURANT_FILTERS);
    setSortBy('relevance');
    setPage(1);
  };

  const headerContent = (
    <View
      style={[
        styles.headerSections,
        isWide ? { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' } : undefined,
      ]}
    >
      <FoodDiscoveryHeader
        isFocused={isFocused}
        onSearchPress={() => router.push('/search')}
      />

      <PromotionCarousel
        promotions={promotions}
        isActive={isFocused}
        onBannerPress={(banner) =>
          router.push(`/category/${banner.targetCategorySlug ?? 'biryani'}`)
        }
      />

      <FoodCategorySection
        title="Explore by Category"
        categories={categories}
        onCategoryPress={(cat) => router.push(`/category/${cat.slug}`)}
      />

      <View style={styles.collectionBlock}>
        <FadeSweep direction="bottom">
          <View style={styles.sectionPad}>
            <SectionHeader
              title="Curated Collections"
              subtitle="Tap any collection to explore"
            />
          </View>
        </FadeSweep>
        <MaskedEdgeContainer fadeWidth={20}>
          <FlatList
            data={collections}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.horizontalList}
            renderItem={({ item }) => (
              <FoodCollectionCard
                collection={item}
                restaurantCount={demoRepository.getRestaurantsForCollection(item).length}
                onPress={(col) => router.push(`/collection/${col.id}`)}
              />
            )}
          />
        </MaskedEdgeContainer>
      </View>

      <StudentMealCollectionSection
        collections={studentCollections}
        dishes={dishes}
        onSelectCollection={(col) => router.push(`/collection/${col.id}`)}
      />

      <View style={styles.listingHeader}>
        <View style={styles.sectionPad}>
          <SectionHeader
            title={`All Restaurants (${filteredRestaurants.length})`}
            subtitle="Demo kitchens & offers"
          />
        </View>
        <RestaurantFilterBar
          filters={filters}
          sortBy={sortBy}
          onOpenSheet={() => setSheetVisible(true)}
          onChangeFilters={(next) => {
            setFilters(next);
            setPage(1);
          }}
          onResetFilters={handleReset}
        />
      </View>
    </View>
  );

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safeArea, { backgroundColor: palette.background.primary }]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <RestaurantResultsList
        restaurants={paginated.items}
        ListHeaderComponent={headerContent}
        onEndReached={() => {
          if (paginated.hasMore) {
            setPage((p) => p + 1);
          }
        }}
        ListFooterComponent={
          <View style={styles.footer}>
            <AppText variant="caption" color={colors.text.tertiary} align="center">
              {paginated.hasMore
                ? `Showing ${paginated.items.length} of ${filteredRestaurants.length} demo kitchens • Scroll for more`
                : DEMO_DATA_DISCLAIMER}
            </AppText>
          </View>
        }
        onRestaurantPress={(r) => router.push(`/restaurant/${r.id}`)}
        onClearFilters={handleReset}
      />

      <RestaurantFilterSheet
        visible={sheetVisible}
        filters={filters}
        sortBy={sortBy}
        onClose={() => setSheetVisible(false)}
        onApply={(nextFilters, nextSort) => {
          setFilters(nextFilters);
          setSortBy(nextSort);
          setPage(1);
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
  headerSections: {
    gap: layout.sectionGap,
    paddingBottom: spacing.sm,
  },
  collectionBlock: {
    gap: spacing.md,
  },
  sectionPad: {
    paddingHorizontal: layout.screenHorizontal,
  },
  horizontalList: {
    paddingHorizontal: layout.screenHorizontal,
    gap: spacing.md,
  },
  listingHeader: {
    gap: spacing.xs,
  },
  footer: {
    paddingHorizontal: layout.screenHorizontal,
    paddingTop: spacing.base,
  },
});
