import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import {
  AppText,
  CampusPoolInfoSheet,
  FoodImage,
  TimelyOrderingInfoSheet,
} from '@/components';
import {
  WebRestaurantCard,
  WebShell,
  getRestaurantGridColumns,
  webBreakpoints,
  webShadows,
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
import { useFavoritesStore, useLocationStore } from '@/stores';
import { colors, radius } from '@/theme';

type QuickFilterChip =
  | 'all'
  | 'fast'
  | 'rating4'
  | 'veg'
  | 'offers'
  | 'pool';

export default function WebHomeScreen() {
  const { width } = useWindowDimensions();
  const { palette } = useAppTheme();

  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const favoriteIdsList = useFavoritesStore((s) => s.favoriteRestaurantIds);
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);
  const favoriteSet = useMemo(() => new Set(favoriteIdsList), [favoriteIdsList]);

  const [heroQuery, setHeroQuery] = useState('');
  const [activeChip, setActiveChip] = useState<QuickFilterChip>('all');
  const [sortBy, setSortBy] = useState<RestaurantSortOption>('relevance');
  const [visibleCount, setVisibleCount] = useState(16);
  const [poolInfoVisible, setPoolInfoVisible] = useState(false);
  const [timelyInfoVisible, setTimelyInfoVisible] = useState(false);

  const categoryScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const featuredScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [categoryOffset, setCategoryOffset] = useState(0);
  const [featuredOffset, setFeaturedOffset] = useState(0);

  const isDesktop = width >= webBreakpoints.desktop;
  const isTabletUp = width >= webBreakpoints.tablet;
  const gridColumns = getRestaurantGridColumns(width);
  const gap = 20;

  const categories = useMemo(() => demoRepository.getDiscoveryCategories().slice(0, 16), []);
  const featuredRestaurants = useMemo(() => demoRepository.getFeaturedRestaurants(10), []);
  const allRestaurants = useMemo(() => demoRepository.getAvailableRestaurants(), []);

  const filteredRestaurants = useMemo(() => {
    const filters: RestaurantFilterState = {
      ...DEFAULT_RESTAURANT_FILTERS,
      pureVegOnly: activeChip === 'veg',
      minRating: activeChip === 'rating4' ? 4.0 : null,
      maxDeliveryMinutes: activeChip === 'fast' ? 28 : null,
      hasOffersOnly: activeChip === 'offers',
    };
    let list = filterRestaurants(allRestaurants, filters);
    if (activeChip === 'pool') {
      list = list.filter((r) => r.branch.supportsCampusPool);
    }
    return sortRestaurants(list, sortBy);
  }, [allRestaurants, activeChip, sortBy]);

  const displayedRestaurants = useMemo(
    () => filteredRestaurants.slice(0, visibleCount),
    [filteredRestaurants, visibleCount],
  );

  const handleHeroSearch = () => {
    const q = heroQuery.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
  };

  const scrollRow = (
    ref: React.RefObject<React.ComponentRef<typeof ScrollView> | null>,
    current: number,
    delta: number,
    setter: (v: number) => void,
  ) => {
    const next = Math.max(0, current + delta);
    setter(next);
    ref.current?.scrollTo({ x: next, animated: true });
  };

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
      {/* 1. Swiggy-inspired Editorial Hero + Instant Search */}
      <View
        style={[
          styles.heroBanner,
          {
            backgroundColor: colors.background.warmTint ?? '#FFF6EE',
            borderColor: colors.brand.primaryTintStrong,
          },
          webShadows.card,
        ]}
      >
        <View style={[styles.heroContent, !isDesktop && styles.heroContentStacked]}>
          <View style={styles.heroLeft}>
            <View style={styles.heroEyebrow}>
              <Ionicons name="sparkles" size={14} color={colors.brand.primary} />
              <AppText variant="caption" color={colors.brand.primaryDark} style={styles.eyebrowText}>
                {selectedLocation
                  ? `Delivering to ${selectedLocation.label}`
                  : 'Campus Food Delivery • Demo & Connected'}
              </AppText>
            </View>
            <AppText
              variant="display"
              color={palette.text.primary}
              style={[styles.heroTitle, !isTabletUp && styles.heroTitleMobile]}
            >
              Order from campus favourites, delivered to your gate.
            </AppText>
            <AppText variant="body" color={palette.text.secondary} style={styles.heroSubtitle}>
              Explore 105 campus-area kitchens, split delivery fees with Campus Food Pooling, or
              lock in class-break meals with Timely Ordering.
            </AppText>

            <View
              style={[
                styles.heroSearchBox,
                {
                  backgroundColor: palette.surface.card,
                  borderColor: palette.border.default,
                },
                webShadows.card,
              ]}
            >
              <Ionicons name="search" size={20} color={colors.brand.primary} />
              <TextInput
                value={heroQuery}
                onChangeText={setHeroQuery}
                onSubmitEditing={handleHeroSearch}
                placeholder="Search for biryani, pizza, dosa, or restaurants..."
                placeholderTextColor={palette.text.tertiary}
                returnKeyType="search"
                style={[styles.heroSearchInput, { color: palette.text.primary }]}
              />
              <Pressable
                accessibilityRole="button"
                onPress={handleHeroSearch}
                style={[styles.heroSearchBtn, webTransition('background-color', 150)]}
              >
                <AppText variant="captionBold" color={colors.text.inverse} style={styles.heroSearchBtnText}>
                  Search
                </AppText>
              </Pressable>
            </View>
          </View>

          {/* ZestFlow Innovations Quick Cards */}
          <View style={[styles.innovationsCol, !isDesktop && styles.innovationsRow]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setPoolInfoVisible(true)}
              style={[
                styles.innovationPillCard,
                { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
                webTransition('transform, border-color', 160),
              ]}
            >
              <View style={[styles.innovationIcon, { backgroundColor: colors.status.successBg }]}>
                <Ionicons name="people" size={18} color={colors.status.success} />
              </View>
              <View style={styles.innovationTextCol}>
                <AppText variant="captionBold" color={palette.text.primary} style={styles.boldText}>
                  Campus Food Pooling
                </AppText>
                <AppText variant="caption" color={palette.text.secondary}>
                  Share a hostel-gate rider & save ₹15–₹25
                </AppText>
              </View>
              <Ionicons name="chevron-forward" size={16} color={palette.text.tertiary} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => setTimelyInfoVisible(true)}
              style={[
                styles.innovationPillCard,
                { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
                webTransition('transform, border-color', 160),
              ]}
            >
              <View style={[styles.innovationIcon, { backgroundColor: colors.brand.primaryTint }]}>
                <Ionicons name="time" size={18} color={colors.brand.primary} />
              </View>
              <View style={styles.innovationTextCol}>
                <AppText variant="captionBold" color={palette.text.primary} style={styles.boldText}>
                  Timely Ordering
                </AppText>
                <AppText variant="caption" color={palette.text.secondary}>
                  Schedule hot delivery for your lunch break
                </AppText>
              </View>
              <Ionicons name="chevron-forward" size={16} color={palette.text.tertiary} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/showcase/live-pulse-demo')}
              style={[
                styles.innovationPillCard,
                { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
                webTransition('transform, border-color', 160),
              ]}
            >
              <View style={[styles.innovationIcon, { backgroundColor: colors.brand.accentBlueTint }]}>
                <Ionicons name="pulse" size={18} color={colors.brand.accentBlue} />
              </View>
              <View style={styles.innovationTextCol}>
                <AppText variant="captionBold" color={palette.text.primary} style={styles.boldText}>
                  48h Live-Pulse Reviews
                </AppText>
                <AppText variant="caption" color={palette.text.secondary}>
                  Real-time verified dish quality signals
                </AppText>
              </View>
              <Ionicons name="chevron-forward" size={16} color={palette.text.tertiary} />
            </Pressable>
          </View>
        </View>
      </View>

      {/* 2. "What's on your mind?" Category Carousel */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <AppText variant="h2" color={palette.text.primary} style={styles.sectionTitle}>
            What&apos;s on your mind?
          </AppText>
          {isTabletUp ? (
            <View style={styles.arrowPair}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Scroll categories left"
                onPress={() => scrollRow(categoryScrollRef, categoryOffset, -420, setCategoryOffset)}
                style={[styles.circleArrow, { backgroundColor: palette.surface.muted }]}
              >
                <Ionicons name="arrow-back" size={16} color={palette.text.primary} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Scroll categories right"
                onPress={() => scrollRow(categoryScrollRef, categoryOffset, 420, setCategoryOffset)}
                style={[styles.circleArrow, { backgroundColor: palette.surface.muted }]}
              >
                <Ionicons name="arrow-forward" size={16} color={palette.text.primary} />
              </Pressable>
            </View>
          ) : null}
        </View>

        <ScrollView
          ref={categoryScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
          onScroll={(e) => setCategoryOffset(e.nativeEvent.contentOffset.x)}
          scrollEventThrottle={16}
        >
          {categories.map((cat) => (
            <Pressable
              key={cat.id}
              accessibilityRole="button"
              onPress={() => router.push(`/category/${cat.id}`)}
              style={[styles.categoryItem, webTransition('transform', 160)]}
            >
              <View style={styles.categoryImageWrap}>
                <FoodImage
                  uri={cat.imageUrl ?? featuredRestaurants[0]?.imageUrl ?? ''}
                  aspectRatio={1}
                  borderRadius={999}
                  accessibilityLabel={cat.name}
                />
              </View>
              <AppText
                variant="captionBold"
                color={palette.text.primary}
                numberOfLines={1}
                style={styles.categoryLabel}
              >
                {cat.name}
              </AppText>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <View style={[styles.divider, { backgroundColor: palette.border.subtle }]} />

      {/* 3. Top Restaurant Chains / Featured Carousel */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <View>
            <AppText variant="h2" color={palette.text.primary} style={styles.sectionTitle}>
              Top campus restaurant picks
            </AppText>
            <AppText variant="bodySmall" color={palette.text.secondary}>
              Highest-rated kitchens near your hostel &amp; academic blocks
            </AppText>
          </View>
          {isTabletUp ? (
            <View style={styles.arrowPair}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Scroll featured restaurants left"
                onPress={() => scrollRow(featuredScrollRef, featuredOffset, -540, setFeaturedOffset)}
                style={[styles.circleArrow, { backgroundColor: palette.surface.muted }]}
              >
                <Ionicons name="arrow-back" size={16} color={palette.text.primary} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Scroll featured restaurants right"
                onPress={() => scrollRow(featuredScrollRef, featuredOffset, 540, setFeaturedOffset)}
                style={[styles.circleArrow, { backgroundColor: palette.surface.muted }]}
              >
                <Ionicons name="arrow-forward" size={16} color={palette.text.primary} />
              </Pressable>
            </View>
          ) : null}
        </View>

        <ScrollView
          ref={featuredScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.featuredScroll}
          onScroll={(e) => setFeaturedOffset(e.nativeEvent.contentOffset.x)}
          scrollEventThrottle={16}
        >
          {featuredRestaurants.map((rest) => (
            <View key={rest.id} style={styles.featuredCardSlot}>
              <WebRestaurantCard
                restaurant={rest}
                isFavorite={favoriteSet.has(rest.id)}
                onPress={() => router.push(`/restaurant/${rest.id}`)}
                onToggleFavorite={() => toggleFavorite(rest.id)}
              />
            </View>
          ))}
        </ScrollView>
      </View>

      <View style={[styles.divider, { backgroundColor: palette.border.subtle }]} />

      {/* 4. Filterable Multi-Column Restaurant Discovery Grid */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <View>
            <AppText variant="h2" color={palette.text.primary} style={styles.sectionTitle}>
              Restaurants with online food delivery
            </AppText>
            <AppText variant="bodySmall" color={palette.text.secondary}>
              {filteredRestaurants.length} kitchens available around campus
            </AppText>
          </View>
        </View>

        {/* Swiggy-style Filter & Sort Pill Bar */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterBar}
        >
          {(
            [
              { key: 'all', label: 'All Kitchens' },
              { key: 'fast', label: 'Fast Delivery' },
              { key: 'rating4', label: 'Ratings 4.0+' },
              { key: 'veg', label: 'Pure Veg' },
              { key: 'offers', label: 'Great Offers' },
              { key: 'pool', label: 'Campus Pool Ready' },
            ] as { key: QuickFilterChip; label: string }[]
          ).map((chip) => {
            const selected = activeChip === chip.key;
            return (
              <Pressable
                key={chip.key}
                accessibilityRole="button"
                onPress={() => {
                  setActiveChip(chip.key);
                  setVisibleCount(16);
                }}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: selected ? colors.brand.secondary : palette.surface.card,
                    borderColor: selected ? colors.brand.secondary : palette.border.default,
                  },
                  webTransition('background-color, border-color', 150),
                ]}
              >
                <AppText
                  variant="captionBold"
                  color={selected ? colors.text.inverse : palette.text.primary}
                >
                  {chip.label}
                </AppText>
              </Pressable>
            );
          })}

          <View style={styles.sortDivider} />

          {(
            [
              { key: 'relevance', label: 'Sort: Relevance' },
              { key: 'delivery_time', label: 'Fastest' },
              { key: 'rating', label: 'Top Rated' },
              { key: 'price_low_to_high', label: 'Cost: Low to High' },
            ] as { key: RestaurantSortOption; label: string }[]
          ).map((sOpt) => {
            const selected = sortBy === sOpt.key;
            return (
              <Pressable
                key={sOpt.key}
                accessibilityRole="button"
                onPress={() => setSortBy(sOpt.key)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: selected ? colors.brand.primaryTint : palette.surface.card,
                    borderColor: selected ? colors.brand.primary : palette.border.default,
                  },
                  webTransition('background-color, border-color', 150),
                ]}
              >
                <AppText
                  variant="captionBold"
                  color={selected ? colors.brand.primaryDark : palette.text.primary}
                >
                  {sOpt.label}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Responsive Multi-Column Grid */}
        <View style={[styles.gridWrap, { gap }]}>
          {displayedRestaurants.map((rest) => (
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

        {visibleCount < filteredRestaurants.length ? (
          <View style={styles.loadMoreRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setVisibleCount((prev) => prev + 16)}
              style={[
                styles.loadMoreBtn,
                {
                  borderColor: palette.border.strong,
                  backgroundColor: palette.surface.card,
                },
                webTransition('background-color, border-color', 150),
              ]}
            >
              <AppText variant="captionBold" color={palette.text.primary} style={styles.boldText}>
                Show more restaurants ({filteredRestaurants.length - visibleCount} remaining)
              </AppText>
              <Ionicons name="chevron-down" size={16} color={palette.text.primary} />
            </Pressable>
          </View>
        ) : null}
      </View>

      <CampusPoolInfoSheet visible={poolInfoVisible} onClose={() => setPoolInfoVisible(false)} />
      <TimelyOrderingInfoSheet
        visible={timelyInfoVisible}
        onClose={() => setTimelyInfoVisible(false)}
      />
    </WebShell>
  );
}

const styles = StyleSheet.create({
  heroBanner: {
    borderRadius: radius.xxl,
    borderWidth: 1,
    padding: 28,
    marginBottom: 32,
  },
  heroContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 28,
  },
  heroContentStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  heroLeft: {
    flex: 1.25,
    gap: 14,
  },
  heroEyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.brand.primaryTintStrong,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  eyebrowText: {
    fontWeight: '700',
  },
  heroTitle: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  heroTitleMobile: {
    fontSize: 24,
    lineHeight: 30,
  },
  heroSubtitle: {
    fontSize: 15,
    lineHeight: 22,
    maxWidth: 580,
  },
  heroSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    gap: 10,
    marginTop: 6,
    maxWidth: 580,
  },
  heroSearchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 8,
    // @ts-expect-error web outline
    outlineStyle: 'none',
  },
  heroSearchBtn: {
    backgroundColor: colors.brand.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: radius.md,
  },
  heroSearchBtnText: {
    fontWeight: '700',
  },
  innovationsCol: {
    flex: 0.9,
    gap: 10,
    minWidth: 280,
  },
  innovationsRow: {
    flexDirection: 'column',
  },
  innovationPillCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  innovationIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innovationTextCol: {
    flex: 1,
    gap: 2,
  },
  boldText: {
    fontWeight: '700',
  },
  sectionBlock: {
    marginBottom: 28,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  arrowPair: {
    flexDirection: 'row',
    gap: 8,
  },
  circleArrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryScroll: {
    gap: 22,
    paddingVertical: 4,
  },
  categoryItem: {
    width: 108,
    alignItems: 'center',
    gap: 8,
  },
  categoryImageWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    overflow: 'hidden',
  },
  categoryLabel: {
    textAlign: 'center',
    fontWeight: '600',
  },
  divider: {
    height: 1,
    width: '100%',
    marginBottom: 28,
  },
  featuredScroll: {
    gap: 20,
    paddingVertical: 4,
  },
  featuredCardSlot: {
    width: 280,
  },
  filterBar: {
    gap: 10,
    paddingBottom: 20,
    alignItems: 'center',
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  sortDivider: {
    width: 1,
    height: 22,
    backgroundColor: '#D4D5D9',
    marginHorizontal: 4,
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
  },
  loadMoreRow: {
    alignItems: 'center',
    marginTop: 28,
  },
  loadMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
});
