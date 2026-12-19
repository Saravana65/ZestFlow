import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useScrollHeaderAnimation } from '@/animations';
import {
  AnimatedSearchBar,
  AppButton,
  AppText,
  CampusPoolInfoSheet,
  CurvedServiceTabs,
  DeliveryAddressSheet,
  DeliveryHeader,
  DeliveryLoader,
  DiscoveryFilterKey,
  DiscoveryFilterStrip,
  FadeSweep,
  FeaturedRestaurantsCarousel,
  FoodCategorySection,
  FoodImage,
  SectionHeader,
  PopularDishesSection,
  PromotionCarousel,
  PromotionalCampaignBanner,
  RecentlyViewedHomeSection,
  ResponsiveContainer,
  RestaurantCard,
  ReorderQuickMealsSection,
  RestaurantSection,
  StudentCollectionsBanner,
  TimelyOrderingInfoSheet,
  VegModeToggle,
  ZestFlowServiceTab,
} from '@/components';
import { DEMO_DATA_DISCLAIMER } from '@/data';
import { useAppTheme, useResponsive } from '@/hooks';
import { Restaurant } from '@/models';
import {
  BackendApiError,
  connectedCatalogueRepository,
  demoRepository,
  filterRestaurantsByDiscoveryChip,
} from '@/services';
import { useConnectionStore, useProfileStore } from '@/stores';
import { layout, shadows, spacing } from '@/theme';

export default function HomeScreen() {
  const { palette, isDark } = useAppTheme();
  const { isWide, contentMaxWidth, gridColumns } = useResponsive();
  const preferCampusPool = useProfileStore((s) => s.profile.preferCampusPool);
  const operatingMode = useConnectionStore((s) => s.operatingMode);
  const [connectedRestaurants, setConnectedRestaurants] = useState<Restaurant[]>([]);
  const [connectedLoading, setConnectedLoading] = useState(false);
  const [connectedError, setConnectedError] = useState<string | null>(null);
  const [connectedRetryTick, setConnectedRetryTick] = useState(0);

  React.useEffect(() => {
    if (operatingMode !== 'connected') {
      setConnectedRestaurants([]);
      setConnectedLoading(false);
      setConnectedError(null);
      return;
    }
    const controller = new AbortController();
    setConnectedLoading(true);
    setConnectedError(null);
    connectedCatalogueRepository
      .getRestaurants(controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) {
          setConnectedRestaurants(list);
          setConnectedLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          const msg =
            err instanceof BackendApiError
              ? err.userMessage
              : 'Unable to load connected restaurants from ZestFlow backend.';
          setConnectedError(msg);
          setConnectedRestaurants([]);
          setConnectedLoading(false);
        }
      });
    return () => controller.abort();
  }, [connectedRetryTick, operatingMode]);

  const [isFocused, setIsFocused] = useState(true);
  const [poolInfoVisible, setPoolInfoVisible] = useState(false);
  const [timelyInfoVisible, setTimelyInfoVisible] = useState(false);
  const [addressSheetVisible, setAddressSheetVisible] = useState(false);
  const [serviceTab, setServiceTab] = useState<ZestFlowServiceTab>('food');
  const [vegOnly, setVegOnly] = useState(false);
  const [discoveryFilter, setDiscoveryFilter] = useState<DiscoveryFilterKey>('all');

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      return () => setIsFocused(false);
    }, []),
  );
  const { scrollHandler, headerBackgroundStyle } = useScrollHeaderAnimation(48);

  const promotions = useMemo(() => demoRepository.getPromotions(), []);
  const categories = useMemo(() => demoRepository.getDiscoveryCategories().slice(0, 14), []);
  const allRestaurants = useMemo(
    () => (operatingMode === 'connected' ? connectedRestaurants : demoRepository.getRestaurants()),
    [connectedRestaurants, operatingMode],
  );
  const popularDishes = useMemo(() => demoRepository.getPopularDishes(8), []);

  const filteredPool = useMemo(
    () => filterRestaurantsByDiscoveryChip(allRestaurants, discoveryFilter, vegOnly),
    [allRestaurants, discoveryFilter, vegOnly],
  );

  const featuredRestaurants = useMemo(
    () => filteredPool.filter((r) => r.rating >= 4.2).slice(0, 6),
    [filteredPool],
  );

  const topRestaurants = useMemo(() => {
    if (operatingMode === 'connected') {
      return filteredPool.slice(0, 6);
    }
    const tagged = demoRepository.getRestaurantsByTag('top_rated', 12);
    return filterRestaurantsByDiscoveryChip(tagged, discoveryFilter, vegOnly).slice(0, 6);
  }, [discoveryFilter, filteredPool, operatingMode, vegOnly]);

  const campusPopular = useMemo(() => {
    if (operatingMode === 'connected') {
      return [];
    }
    const topIds = new Set(topRestaurants.map((r) => r.id));
    const tagged = demoRepository
      .getRestaurantsByTag('campus_popular')
      .filter((r) => !topIds.has(r.id));
    return filterRestaurantsByDiscoveryChip(tagged, discoveryFilter, vegOnly).slice(0, 6);
  }, [discoveryFilter, operatingMode, topRestaurants, vegOnly]);

  const quickDelivery = useMemo(() => {
    if (operatingMode === 'connected') {
      return [];
    }
    const usedIds = new Set([
      ...topRestaurants.map((r) => r.id),
      ...campusPopular.map((r) => r.id),
    ]);
    const tagged = demoRepository
      .getRestaurantsByTag('quick_delivery')
      .filter((r) => !usedIds.has(r.id));
    return filterRestaurantsByDiscoveryChip(tagged, discoveryFilter, vegOnly).slice(0, 6);
  }, [campusPopular, discoveryFilter, operatingMode, topRestaurants, vegOnly]);

  const handleServiceTabSelect = (nextTab: ZestFlowServiceTab) => {
    setServiceTab(nextTab);
    if (nextTab === 'campus_pool') {
      setDiscoveryFilter('campus_picks');
      setPoolInfoVisible(true);
    } else if (nextTab === 'schedule') {
      setTimelyInfoVisible(true);
    } else if (nextTab === 'offers') {
      setDiscoveryFilter('offers');
    } else {
      setDiscoveryFilter('all');
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safeArea, { backgroundColor: palette.background.primary }]}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={Platform.OS === 'web' ? undefined : [1]}
        contentContainerStyle={[
          styles.scrollContent,
          { backgroundColor: palette.background.canvas },
        ]}
      >
        <View style={[styles.headerContainer, { backgroundColor: palette.background.primary }]}>
          <ResponsiveContainer>
            <DeliveryHeader
              onLocationPress={() => setAddressSheetVisible(true)}
              savingsBadgeLabel={preferCampusPool ? 'POOL SAVER' : 'DEMO SAVINGS'}
            />
            <CurvedServiceTabs
              activeTab={serviceTab}
              onSelectTab={handleServiceTabSelect}
            />
          </ResponsiveContainer>
        </View>

        <View
          style={[
            styles.stickySearchWrap,
            { backgroundColor: palette.background.primary },
            Platform.OS === 'web' ? ({ position: 'sticky', top: 0, zIndex: 20 } as any) : null,
          ]}
        >
          <Animated.View
            style={[
              styles.stickyElevationBg,
              {
                backgroundColor: palette.background.primary,
                borderBottomColor: palette.border.subtle,
              },
              headerBackgroundStyle,
            ]}
          />
          <ResponsiveContainer>
            <View style={styles.searchRowPad}>
              <View style={styles.searchFlex}>
                <AnimatedSearchBar
                  isActive={isFocused}
                  onPress={() => router.push(operatingMode === 'connected' ? '/connected?screen=shop' : '/search')}
                  onVoicePress={() => router.push(operatingMode === 'connected' ? '/connected?screen=shop' : '/search?voice=1')}
                />
              </View>
              {operatingMode === "demo" && <VegModeToggle
                enabled={vegOnly}
                onToggle={setVegOnly}
              />}
            </View>
          </ResponsiveContainer>
        </View>

        <View style={[styles.feedSections, isWide ? { maxWidth: contentMaxWidth, width: "100%", alignSelf: "center" } : undefined]}>
          {operatingMode === 'connected' ? (
            <View
              testID="connected-home-banner"
              style={{
                backgroundColor: palette.surface.card,
                borderColor: palette.border.subtle,
                borderWidth: 1,
                borderRadius: 14,
                padding: spacing.md,
                gap: spacing.xs,
              }}
            >
              <AppText variant="captionBold" color={palette.brand.primary}>
                Connected Mode • ZestFlow Logistics Backend
              </AppText>
              {connectedLoading ? (
                <DeliveryLoader message="Loading verified backend restaurants..." />
              ) : connectedError ? (
                <>
                  <AppText variant="caption" color={palette.status.error}>
                    {connectedError}
                  </AppText>
                  <AppButton
                    label="Retry Backend"
                    variant="secondary"
                    onPress={() => setConnectedRetryTick((t) => t + 1)}
                  />
                </>
              ) : (
                <AppText variant="caption" color={palette.text.secondary}>
                  {connectedRestaurants.length} restaurants serving Keesara Campus
                </AppText>
              )}
            </View>
          ) : null}

          {operatingMode === 'connected' ? (
            <View style={{ gap: spacing.md }}>
              <SectionHeader title="Campus restaurants" />
              <ScrollView horizontal showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: spacing.md }}>
                {connectedRestaurants.map(restaurant => (
                  <Pressable
                    key={restaurant.id}
                    accessibilityRole="button"
                    accessibilityLabel={`View menu for ${restaurant.name}`}
                    onPress={() => router.push(`/restaurant/${restaurant.id}`)}
                    style={{ width: 180, gap: spacing.xs }}
                  >
                    <FoodImage uri={restaurant.imageUrl} aspectRatio={1} />
                    <AppText variant="bodyMedium">{restaurant.name}</AppText>
                    <AppText variant="caption">{restaurant.cuisines.join(' � ')}</AppText>
                    {!restaurant.isAvailable && <AppText variant="caption">Unavailable</AppText>}
                  </Pressable>
                ))}
              </ScrollView>
              <AppButton label="View cart" onPress={() => router.push('/cart')} />
            </View>
          ) : <>
          <DiscoveryFilterStrip
            selectedKey={discoveryFilter}
            onSelect={setDiscoveryFilter}
          />

          <PromotionalCampaignBanner
            onPress={() => router.push('/collection/col-top-rated')}
          />

          <FadeSweep direction="bottom">
            <PromotionCarousel
              promotions={promotions}
              isActive={isFocused}
              onBannerPress={(banner) =>
                router.push(`/category/${banner.targetCategorySlug ?? 'biryani'}`)
              }
            />
          </FadeSweep>

          <FoodCategorySection
            categories={categories}
            onCategoryPress={(cat) => router.push(`/category/${cat.slug}`)}
          />


          <FeaturedRestaurantsCarousel
            restaurants={featuredRestaurants}
            onRestaurantPress={(item) => router.push(`/restaurant/${item.id}`)}
          />

          <ReorderQuickMealsSection
            quickRestaurants={quickDelivery.length > 0 ? quickDelivery : filteredPool}
            onRestaurantPress={(item) => router.push(`/restaurant/${item.id}`)}
          />

          <RecentlyViewedHomeSection />

          <StudentCollectionsBanner
            onCampusPoolPress={() => setPoolInfoVisible(true)}
            onSchedulePress={() => setTimelyInfoVisible(true)}
          />

          <RestaurantSection
            title="Top Restaurants Near You"
            subtitle={vegOnly ? 'Pure veg demo kitchens' : 'Highest rated demo kitchens'}
            restaurants={topRestaurants.length > 0 ? topRestaurants : filteredPool.slice(0, 10)}
            actionLabel="See all"
            onActionPress={() => router.push('/collection/col-top-rated')}
            onRestaurantPress={(item) => router.push(`/restaurant/${item.id}`)}
          />

          <PopularDishesSection
            dishes={
              vegOnly
                ? popularDishes.filter((d) => d.dietaryType === 'veg')
                : popularDishes
            }
            onDishPress={(dish) => router.push(`/restaurant/${dish.restaurantId}`)}
          />


          {campusPopular.length > 0 ? (
            <RestaurantSection
              title="Popular Around Campus"
              subtitle="Student favourites & hostel-friendly picks"
              restaurants={campusPopular}
              onRestaurantPress={(item) => router.push(`/restaurant/${item.id}`)}
            />
          ) : null}

          {quickDelivery.length > 0 ? (
            <RestaurantSection
              title="Quick Delivery & Affordable"
              subtitle="Fastest demo ETAs under 25 mins"
              restaurants={quickDelivery}
              onRestaurantPress={(item) => router.push(`/restaurant/${item.id}`)}
            />
          ) : null}

          </>}

          {operatingMode === "demo" && <View style={styles.footerDisclaimer}>
            <AppText variant="overline" color={palette.text.tertiary} align="center">
              PROTOTYPE DEMONSTRATION DATA
            </AppText>
            <AppText variant="caption" color={palette.text.tertiary} align="center">
              {DEMO_DATA_DISCLAIMER}
            </AppText>
          </View>}
        </View>
      </ScrollView>

      <DeliveryAddressSheet
        visible={addressSheetVisible}
        onClose={() => setAddressSheetVisible(false)}
      />

      <CampusPoolInfoSheet
        visible={poolInfoVisible}
        onClose={() => setPoolInfoVisible(false)}
      />

      <TimelyOrderingInfoSheet
        visible={timelyInfoVisible}
        onClose={() => setTimelyInfoVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: spacing.xxl,
  },
  headerContainer: {
    paddingHorizontal: layout.screenHorizontal,
    gap: spacing.xs,
  },
  stickySearchWrap: {
    paddingBottom: spacing.sm,
    position: 'relative',
  },
  stickyElevationBg: {
    ...StyleSheet.absoluteFill,
    borderBottomWidth: 1,
    ...shadows.sm,
  },
  searchRowPad: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenHorizontal,
    paddingTop: spacing.xs,
    gap: spacing.xs,
  },
  searchFlex: {
    flex: 1,
  },
  feedSections: {
    paddingTop: spacing.base,
    gap: layout.sectionGap,
  },
  footerDisclaimer: {
    paddingHorizontal: layout.screenHorizontal,
    paddingVertical: spacing.base,
    gap: spacing.xs,
  },
});
