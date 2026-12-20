import { ConnectedDiscovery } from '@/components/connected/ConnectedDiscovery';
import { useConnectionStore as useCheckoutMode } from '@/stores/useConnectionStore';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppText,
  IconButton,
  PopularDishCard,
  RestaurantFilterBar,
  RestaurantFilterSheet,
  RestaurantResultsList,
  SectionHeader,
} from '@/components';
import { RestaurantFilterState, RestaurantSortOption } from '@/models';
import {
  DEFAULT_RESTAURANT_FILTERS,
  demoRepository,
  filterRestaurants,
  sortRestaurants,
} from '@/services';
import { colors, iconSizes, layout, spacing } from '@/theme';

export default function CategoryResultsScreen() {
  const connected = useCheckoutMode(s=>s.operatingMode==='connected');
  
  const { id } = useLocalSearchParams<{id: string}>();
  if (connected) return <ConnectedDiscovery initialQuery={demoRepository.getCategoryByIdOrSlug(id ?? '')?.name ?? ''} />;
  return <LegacyScreen />;
}

function LegacyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const category = demoRepository.getCategoryByIdOrSlug(id ?? '');
  const categoryLabel = category?.name ?? (id ?? 'Category');

  const [filters, setFilters] = useState<RestaurantFilterState>(DEFAULT_RESTAURANT_FILTERS);
  const [sortBy, setSortBy] = useState<RestaurantSortOption>('relevance');
  const [sheetVisible, setSheetVisible] = useState(false);

  const allRestaurants = useMemo(() => demoRepository.getRestaurants(), []);
  const matchingRestaurants = useMemo(() => {
    const filtered = filterRestaurants(allRestaurants, filters, categoryLabel);
    return sortRestaurants(filtered, sortBy);
  }, [allRestaurants, categoryLabel, filters, sortBy]);

  const matchingDishes = useMemo(() => {
    const q = categoryLabel.toLowerCase();
    return demoRepository
      .getPopularDishes()
      .filter(
        (d) =>
          d.name.toLowerCase().includes(q) ||
          d.description.toLowerCase().includes(q),
      );
  }, [categoryLabel]);

  const handleReset = () => {
    setFilters(DEFAULT_RESTAURANT_FILTERS);
    setSortBy('relevance');
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <StatusBar style="dark" />

      <View style={styles.topBar}>
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Go back"
          variant="ghost"
          onPress={() => router.back()}
        />
        <View style={styles.titleWrap}>
          <AppText variant="h3" numberOfLines={1}>
            {categoryLabel}
          </AppText>
          <AppText variant="caption" color={colors.text.tertiary}>
            {matchingRestaurants.length} demo{' '}
            {matchingRestaurants.length === 1 ? 'restaurant' : 'restaurants'}
          </AppText>
        </View>
      </View>

      <RestaurantResultsList
        restaurants={matchingRestaurants}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <RestaurantFilterBar
              filters={filters}
              sortBy={sortBy}
              onOpenSheet={() => setSheetVisible(true)}
              onChangeFilters={setFilters}
              onResetFilters={handleReset}
            />

            {matchingDishes.length > 0 ? (
              <View style={styles.dishesBlock}>
                <View style={styles.sectionPad}>
                  <SectionHeader title={`Popular ${categoryLabel} Dishes`} />
                </View>
                <FlatList
                  data={matchingDishes}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={(item) => item.id}
                  contentContainerStyle={styles.dishesList}
                  renderItem={({ item }) => (
                    <PopularDishCard
                      item={item}
                      onPress={(dish) => router.push(`/restaurant/${dish.restaurantId}`)}
                    />
                  )}
                />
              </View>
            ) : null}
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    backgroundColor: colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  titleWrap: {
    flex: 1,
  },
  listHeader: {
    gap: spacing.md,
    paddingBottom: spacing.xs,
  },
  dishesBlock: {
    gap: spacing.sm,
  },
  sectionPad: {
    paddingHorizontal: layout.screenHorizontal,
  },
  dishesList: {
    paddingHorizontal: layout.screenHorizontal,
    gap: spacing.md,
  },
});
