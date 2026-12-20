import React, { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton, AppText } from '@/components/common';
import { SearchHeader } from '@/components/search/SearchHeader';
import { SearchResultTabs } from '@/components/search/SearchResultTabs';
import { DishSearchCard } from '@/components/search/DishSearchCard';
import { RestaurantResultsList } from '@/components/discovery/RestaurantResultsList';
import { FoodDiscoveryHeader } from '@/components/discovery/FoodDiscoveryHeader';
import { RestaurantCard } from '@/components/restaurant/RestaurantCard';
import { VegModeToggle } from '@/components/home/VegModeToggle';
import { useAppTheme, useResponsive } from '@/hooks';
import { FoodItem, Restaurant, SearchTab } from '@/models';
import { connectedCatalogueRepository } from '@/services/repositories/connectedCatalogueRepository';
import { parseStudentBudgetQuery } from '@/services/searchEngine';
import { useSearchStore } from '@/stores/useSearchStore';
import { spacing } from '@/theme';

export function ConnectedDiscovery({ discovery = false, initialQuery = '', restaurantIds, dishIds }: { discovery?: boolean; initialQuery?: string; restaurantIds?: string[]; dishIds?: string[] }) {
  const { palette } = useAppTheme();
  const { contentMaxWidth } = useResponsive();
  const [query, setQuery] = useState(initialQuery);
  const [veg, setVeg] = useState(false);
  const [tab, setTab] = useState<SearchTab>('restaurants');
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [dishes, setDishes] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      setError('');
      const parsed = parseStudentBudgetQuery(query);
      const job = discovery
        ? connectedCatalogueRepository.getRestaurants(abort.signal).then(restaurants => ({ restaurants, items: [] as FoodItem[] }))
        : connectedCatalogueRepository.search(parsed.isBudgetQuery || parsed.dietaryHint ? parsed.cleanedQuery : query.trim(), parsed.dietaryHint === 'veg' ? 'VEG' : undefined, abort.signal, undefined, parsed.maxPrice ?? undefined);
      void job.then(result => {
        if (abort.signal.aborted) return;
        setRestaurants(result.restaurants);
        setDishes(result.items);
        setLoading(false);
      }).catch(() => {
        if (abort.signal.aborted) return;
        setError('Could not load the campus catalogue. Retry to reconnect.');
        setRestaurants([]);
        setDishes([]);
        setLoading(false);
      });
    }, discovery ? 0 : 180);
    return () => { abort.abort(); clearTimeout(timer); };
  }, [query, discovery, retry]);
  const filteredRestaurants = restaurants.filter(r => (!veg || r.isVegOnly) && (!restaurantIds || restaurantIds.includes(r.id)));
  const filteredDishes = dishes.filter(i => (!veg || i.dietaryType === 'veg') && (!dishIds || dishIds.includes(i.id)));
  const open = (id: string) => { useSearchStore.getState().addRecentRestaurant(id); router.push(`/restaurant/${id}`); };
  const errorView = error ? <View style={{ padding: spacing.md, gap: spacing.sm }}>
    <AppText color={palette.status.error} accessibilityRole="alert">{error}</AppText>
    <AppButton label="Retry" onPress={() => setRetry(n => n + 1)} />
  </View> : null;
  return <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: palette.background.canvas }}>
    {discovery ? <FoodDiscoveryHeader onSearchPress={() => router.push('/search')} onLocationPress={() => router.push('/location')} /> :
      <SearchHeader value={query} onChangeText={setQuery} onBackPress={() => router.canGoBack() ? router.back() : router.replace('/home')} placeholder="Search campus restaurants or dishes" />}
    <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm, alignItems: 'flex-end' }}>
      <VegModeToggle enabled={veg} onToggle={setVeg} />
    </View>
    {!discovery && <SearchResultTabs activeTab={tab} onSelectTab={setTab} restaurantCount={filteredRestaurants.length} dishCount={filteredDishes.length} />}
    {errorView}
    {discovery ? <RestaurantResultsList restaurants={filteredRestaurants} loading={loading} onRestaurantPress={restaurant => open(restaurant.id)} /> :
      <ScrollView contentContainerStyle={{ width: '100%', maxWidth: contentMaxWidth, alignSelf: 'center', padding: spacing.md, gap: spacing.md }}>
        {loading ? <AppText>Searching campus catalogue…</AppText> :
          tab === 'restaurants' ? filteredRestaurants.map(restaurant => <RestaurantCard key={restaurant.id} restaurant={restaurant} onPress={() => open(restaurant.id)} />) :
          filteredDishes.map(item => <DishSearchCard connected key={item.id}
            match={{ item, score: 1, matchedTerms: [], restaurant: restaurants.find(r => r.id === item.restaurantId) }}
            query={query} onPressDish={() => { useSearchStore.getState().addRecentDish(item.id); open(item.restaurantId); }} onPressRestaurant={open} />)}
        {!error && !loading && (tab === 'restaurants' ? filteredRestaurants.length : filteredDishes.length) === 0 && <AppText>No matches in the connected catalogue.</AppText>}
      </ScrollView>}
  </SafeAreaView>;
}
