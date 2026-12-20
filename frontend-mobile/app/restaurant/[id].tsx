import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AppButton,
  AppText,
  BottomSheet,
  DynamicViewpointImage,
  FadeSweep,
  FloatingMenuButton,
  FoodCustomizationSheet,
  MaskedEdgeContainer,
  MenuCategoryHeader,
  MenuDietaryFilters,
  MenuItemCard,
  MenuSearchBar,
  PopularDishCard,
  RestaurantInformationCard,
  RestaurantNavigationHeader,
  RestaurantOffersCarousel,
  SectionHeader,
  StickyCartPreview,
} from '@/components';
import { CustomizationSelection, FoodItem } from '@/models';
import {
  connectedCatalogueRepository,
  DEFAULT_MENU_FILTERS,
  demoRepository,
  formatConnectedError,
  getRecommendedBestsellers,
  getRestaurantMenuSections,
  getRestaurantOffers,
  MenuFilterState,
  MenuSectionData,
} from '@/services';
import { useAppTheme, useResponsive } from '@/hooks';
import { useCartStore, useConnectionStore } from '@/stores';
import { colors, imageAspectRatios, layout, radius, spacing } from '@/theme';

export default function RestaurantDetailsScreen() {
  const { palette, isDark } = useAppTheme();
  const { isWide, contentMaxWidth } = useResponsive();
  const { id } = useLocalSearchParams<{ id: string }>();
  const operatingMode = useConnectionStore((s) => s.operatingMode);
  const localRestaurant =
    operatingMode === 'demo' ? demoRepository.getRestaurantById(id ?? '') : undefined;
  const [connectedDetail, setConnectedDetail] = useState<{
    restaurant: ReturnType<typeof demoRepository.getRestaurantById>;
    menu: FoodItem[];
  } | null>(null);
  const [connectedLoading, setConnectedLoading] = useState(operatingMode === 'connected');
  const [connectedError, setConnectedError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  React.useEffect(() => {
    if (operatingMode !== 'connected' || !id) {
      setConnectedDetail(null);
      setConnectedLoading(false);
      setConnectedError(null);
      return;
    }
    const controller = new AbortController();
    setConnectedLoading(true);
    setConnectedError(null);
    connectedCatalogueRepository
      .getRestaurantDetail(id, controller.signal)
      .then((detail) => {
        if (!controller.signal.aborted) {
          setConnectedDetail({ restaurant: detail.restaurant, menu: detail.menu });
          setConnectedLoading(false);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setConnectedDetail(null);
          setConnectedError(formatConnectedError(err, 'Could not load restaurant menu.'));
          setConnectedLoading(false);
        }
      });
    return () => controller.abort();
  }, [id, operatingMode, retryTick]);

  const restaurant =
    operatingMode === 'connected' ? connectedDetail?.restaurant : localRestaurant;

  const scrollY = useSharedValue(0);
  const searchInputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
  const sectionListRef = useRef<SectionList<FoodItem, MenuSectionData>>(null);

  const [menuQuery, setMenuQuery] = useState('');
  const [menuFilters, setMenuFilters] = useState<MenuFilterState>(DEFAULT_MENU_FILTERS);
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
  const [customizingItem, setCustomizingItem] = useState<FoodItem | null>(null);
  const [conflictItem, setConflictItem] = useState<{
    item: FoodItem;
    selections?: CustomizationSelection[];
    quantity?: number;
    existingRestaurantName: string;
  } | null>(null);

  const cartItemCount = useCartStore((s) =>
    s.items.reduce((sum, entry) => sum + entry.quantity, 0),
  );
  const tryAddItem = useCartStore((s) => s.tryAddItem);
  const replaceCartWithItem = useCartStore((s) => s.replaceCartWithItem);

  const rawSections = useMemo(() => {
    if (!restaurant) return [];
    if (operatingMode === 'connected' && connectedDetail) {
      const grouped = new Map<string, FoodItem[]>();
      const q = menuQuery.trim().toLowerCase();
      for (const item of connectedDetail.menu) {
        if (q && !item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) {
          continue;
        }
        if (
          menuFilters.dietaryTypes.length > 0 &&
          !menuFilters.dietaryTypes.includes(item.dietaryType)
        ) {
          continue;
        }
        const cat = item.foodCategory ?? 'Menu';
        const list = grouped.get(cat) ?? [];
        list.push(item);
        grouped.set(cat, list);
      }
      return Array.from(grouped.entries()).map(([title, data], idx) => ({
        categoryId: `conn-cat-${idx}`,
        title,
        sortOrder: idx,
        totalCount: data.length,
        data,
      }));
    }
    return getRestaurantMenuSections(restaurant.id, menuQuery, menuFilters);
  }, [connectedDetail, menuFilters, menuQuery, operatingMode, restaurant]);

  const sections = useMemo(
    () =>
      rawSections.map((sec) => ({
        ...sec,
        data: collapsedIds.has(sec.categoryId) ? [] : sec.data,
      })),
    [collapsedIds, rawSections],
  );

  const bestsellers = useMemo(() => {
    if (!restaurant) return [];
    if (operatingMode === 'connected') {
      return (connectedDetail?.menu ?? []).filter((item) => item.isAvailable).slice(0, 6);
    }
    return getRecommendedBestsellers(restaurant.id, 6);
  }, [connectedDetail, operatingMode, restaurant]);

  if (operatingMode === 'connected' && connectedLoading) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <View style={styles.notFoundBox}>
          <ActivityIndicator size="large" color={colors.brand.primary} />
          <AppText variant="bodySmall" color={colors.text.secondary} align="center">
            Loading restaurant menu from ZestFlow server…
          </AppText>
        </View>
      </SafeAreaView>
    );
  }

  if (operatingMode === 'connected' && connectedError) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <View style={styles.notFoundBox}>
          <AppText variant="h3" align="center">
            Could not load restaurant
          </AppText>
          <AppText variant="bodySmall" color={colors.status.error} align="center">
            {connectedError}
          </AppText>
          <AppButton label="Retry" onPress={() => setRetryTick((n) => n + 1)} />
          <AppButton label="Back to Home" variant="outline" onPress={() => router.replace('/(tabs)/home')} />
        </View>
      </SafeAreaView>
    );
  }

  if (!restaurant) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
        <StatusBar style="dark" />
        <View style={styles.notFoundBox}>
          <AppText variant="h2" align="center">
            Restaurant not found
          </AppText>
          <AppText variant="bodySmall" color={colors.text.secondary} align="center">
            {operatingMode === 'connected'
              ? 'This restaurant ID is not available in the connected campus catalogue.'
              : 'This restaurant ID is not present in the local demonstration catalogue.'}
          </AppText>
          <AppButton label="Back to Home" onPress={() => router.replace('/(tabs)/home')} />
        </View>
      </SafeAreaView>
    );
  }

  const offers = getRestaurantOffers(restaurant);
  const isClosed = restaurant.isAvailable === false || !restaurant.branch.isOpen;
  const hasActiveFilterOrQuery =
    menuQuery.trim().length > 0 ||
    menuFilters.dietaryTypes.length > 0 ||
    menuFilters.bestsellersOnly ||
    menuFilters.availableOnly;

  const toggleSection = (categoryId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(categoryId)) next.delete(categoryId);
      else next.add(categoryId);
      return next;
    });
  };

  const handleJumpToSection = (sectionIndex: number, categoryId: string) => {
    // Ensure target section is expanded before scrolling
    setCollapsedIds((prev) => {
      if (!prev.has(categoryId)) return prev;
      const next = new Set(prev);
      next.delete(categoryId);
      return next;
    });

    try {
      sectionListRef.current?.scrollToLocation({
        sectionIndex,
        itemIndex: 0,
        animated: true,
        viewOffset: 16,
      });
    } catch {
      // Graceful no-op if list layout isn't measured yet
    }
  };

  const handleRestaurantConflict = (
    item: FoodItem,
    existingRestaurantId: string,
    selections?: CustomizationSelection[],
    quantity?: number,
  ) => {
    const existingRest =
      operatingMode === 'demo'
        ? demoRepository.getRestaurantById(existingRestaurantId)
        : undefined;
    setConflictItem({
      item,
      selections,
      quantity,
      existingRestaurantName: existingRest?.name ?? 'another restaurant',
    });
  };

  const listHeader = (
    <View style={[styles.headerSections, { backgroundColor: palette.background.primary }]}>
      <View style={styles.heroWrap}>
        <DynamicViewpointImage
          uri={restaurant.imageUrl}
          aspectRatio={imageAspectRatios.banner}
          borderRadius={radius.xl}
          scrollOffset={scrollY}
          showBottomScrim
          accessibilityLabel={restaurant.name}
        />
      </View>

      <FadeSweep direction="bottom">
        <RestaurantInformationCard restaurant={restaurant} />
      </FadeSweep>
      <RestaurantOffersCarousel offers={offers} />

      <View style={styles.controlsWrap}>
        <MenuSearchBar
          value={menuQuery}
          onChangeText={setMenuQuery}
          restaurantName={restaurant.name}
          inputRef={searchInputRef}
        />
        <MenuDietaryFilters filters={menuFilters} onChange={setMenuFilters} />
      </View>

      {!hasActiveFilterOrQuery && bestsellers.length > 0 ? (
        <View style={styles.bestsellerBlock}>
          <SectionHeader
            title="Recommended & Bestsellers"
            subtitle="Popular picks from this kitchen"
          />
          <MaskedEdgeContainer fadeWidth={18}>
            <FlatList
              data={bestsellers}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(item) => `rec-${item.id}`}
              contentContainerStyle={styles.bestsellerList}
              renderItem={({ item }) => (
                <PopularDishCard
                  item={item}
                  width={168}
                  onPress={(dish) => router.push(`/dish/${dish.id}`)}
                />
              )}
            />
          </MaskedEdgeContainer>
        </View>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <RestaurantNavigationHeader
        restaurant={restaurant}
        scrollY={scrollY}
        onBackPress={() => router.back()}
        onSearchPress={() => searchInputRef.current?.focus()}
      />

      <SectionList
        ref={sectionListRef}
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        onScroll={(event) => {
          scrollY.value = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={16}
        onScrollToIndexFailed={() => {}}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <AppText variant="title" align="center">
              No matching menu items
            </AppText>
            <AppText variant="bodySmall" color={colors.text.secondary} align="center">
              Try clearing your menu search or dietary filters.
            </AppText>
            <AppButton
              label="Reset Menu Filters"
              variant="outline"
              onPress={() => {
                setMenuQuery('');
                setMenuFilters(DEFAULT_MENU_FILTERS);
              }}
            />
          </View>
        }
        contentContainerStyle={[
          styles.listContent,
          isWide && { maxWidth: contentMaxWidth, width: "100%", alignSelf: "center" },
          { paddingBottom: cartItemCount > 0 ? 140 : 90 },
        ]}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeaderWrap}>
            <MenuCategoryHeader
              title={section.title}
              itemCount={section.totalCount}
              expanded={!collapsedIds.has(section.categoryId)}
              onToggle={() => toggleSection(section.categoryId)}
            />
          </View>
        )}
        renderItem={({ item }) => (
          <MenuItemCard
            item={item}
            restaurantClosed={isClosed}
            onPressDish={(dish) => {
              if (dish.customizationAvailable) {
                setCustomizingItem(dish);
              } else {
                router.push(`/dish/${dish.id}`);
              }
            }}
            onRestaurantConflict={handleRestaurantConflict}
          />
        )}
      />

      <FloatingMenuButton
        sections={rawSections}
        activeCategoryId={rawSections[0]?.categoryId}
        hasStickyCart={cartItemCount > 0}
        onSelectSection={handleJumpToSection}
      />

      <StickyCartPreview />

      <FoodCustomizationSheet
        visible={customizingItem !== null}
        item={customizingItem}
        onClose={() => setCustomizingItem(null)}
        onConfirmAdd={(item, selections, qty) => {
          const res = tryAddItem(item, selections, qty);
          setCustomizingItem(null);
          if (!res.added && res.reason === 'different_restaurant' && res.conflictRestaurantId) {
            handleRestaurantConflict(item, res.conflictRestaurantId, selections, qty);
          }
        }}
      />

      <BottomSheet
        visible={conflictItem !== null}
        onClose={() => setConflictItem(null)}
        title="Replace cart items?"
      >
        {conflictItem ? (
          <View style={styles.conflictBody}>
            <AppText variant="bodySmall" color={colors.text.secondary}>
              Your cart contains items from {conflictItem.existingRestaurantName}. Would you
              like to clear your existing cart and add {conflictItem.item.name} instead?
            </AppText>
            <View style={styles.conflictActions}>
              <AppButton
                label="Keep existing cart"
                variant="outline"
                onPress={() => setConflictItem(null)}
                style={styles.conflictBtn}
              />
              <AppButton
                label="Replace cart"
                onPress={() => {
                  replaceCartWithItem(
                    conflictItem.item,
                    conflictItem.selections,
                    conflictItem.quantity,
                  );
                  setConflictItem(null);
                }}
                style={styles.conflictBtn}
              />
            </View>
          </View>
        ) : null}
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background.secondary,
  },
  headerSections: {
    padding: layout.screenHorizontal,
    gap: spacing.base,
  },
  heroWrap: {
    paddingBottom: spacing.xs,
  },
  controlsWrap: {
    gap: spacing.sm,
  },
  bestsellerBlock: {
    gap: spacing.sm,
  },
  bestsellerList: {
    gap: spacing.md,
  },
  sectionHeaderWrap: {
    marginTop: spacing.sm,
  },
  listContent: {
    flexGrow: 1,
  },
  emptyBox: {
    margin: layout.screenHorizontal,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.background.primary,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    alignItems: 'center',
    gap: spacing.sm,
  },
  notFoundBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.md,
  },
  conflictBody: {
    gap: spacing.md,
  },
  conflictActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  conflictBtn: {
    flex: 1,
  },
});
