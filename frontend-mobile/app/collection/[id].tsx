import { useConnectionStore } from '@/stores/useConnectionStore';
import { ConnectedDiscovery } from '@/components/connected/ConnectedDiscovery';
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
  getEligibleStudentDishes,
  sortRestaurants,
} from '@/services';
import { colors, iconSizes, layout, spacing } from '@/theme';

export default function CollectionResultsScreen() {
  const connected = useConnectionStore(s => s.operatingMode === 'connected');

  if (connected) return <ConnectedDiscovery />;
  return <DemoScreen />;
}

function DemoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const restaurantCol = demoRepository.getRestaurantCollectionById(id ?? '');
  const studentCol = demoRepository
    .getStudentMealCollections()
    .find((col) => col.id === id);

  const title = restaurantCol?.title ?? studentCol?.title ?? 'Collection';
  const subtitle = restaurantCol?.subtitle ?? studentCol?.subtitle ?? 'Demo collection';

  const [filters, setFilters] = useState<RestaurantFilterState>(DEFAULT_RESTAURANT_FILTERS);
  const [sortBy, setSortBy] = useState<RestaurantSortOption>('relevance');
  const [sheetVisible, setSheetVisible] = useState(false);

  const studentDishes = useMemo(() => {
    if (!studentCol) return [];
    return getEligibleStudentDishes(demoRepository.getPopularDishes(), studentCol);
  }, [studentCol]);

  const baseRestaurants = useMemo(() => {
    if (restaurantCol) {
      return demoRepository.getRestaurantsForCollection(restaurantCol);
    }
    if (studentCol) {
      const restIds = new Set(studentDishes.map((d) => d.restaurantId));
      return demoRepository.getRestaurants().filter((r) => restIds.has(r.id));
    }
    return demoRepository.getRestaurants();
  }, [restaurantCol, studentCol, studentDishes]);

  const displayedRestaurants = useMemo(() => {
    const filtered = filterRestaurants(baseRestaurants, filters);
    return sortRestaurants(filtered, sortBy);
  }, [baseRestaurants, filters, sortBy]);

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
            {title}
          </AppText>
          <AppText variant="caption" color={colors.text.tertiary} numberOfLines={1}>
            {subtitle} • {displayedRestaurants.length} kitchens
          </AppText>
        </View>
      </View>

      <RestaurantResultsList
        restaurants={displayedRestaurants}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <RestaurantFilterBar
              filters={filters}
              sortBy={sortBy}
              onOpenSheet={() => setSheetVisible(true)}
              onChangeFilters={setFilters}
              onResetFilters={handleReset}
            />

            {studentDishes.length > 0 ? (
              <View style={styles.dishesBlock}>
                <View style={styles.sectionPad}>
                  <SectionHeader
                    title={`Eligible Demo Dishes (${studentDishes.length})`}
                    subtitle="Strictly filtered by demonstration price"
                  />
                </View>
                <FlatList
                  data={studentDishes}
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
