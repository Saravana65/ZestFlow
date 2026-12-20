import { Ionicons } from '@expo/vector-icons';
import { Redirect as ConnectedRedirect, router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';

import {
  AppButton,
  AppText,
  BottomSheet,
  FoodCustomizationSheet,
  FoodImage,
} from '@/components';
import { WebShell, webLayout, webShadows, webTransition } from '@/components/web';
import { useAppTheme } from '@/hooks';
import { CustomizationSelection, FoodItem } from '@/models';
import {
  DEFAULT_MENU_FILTERS,
  demoRepository,
  getRestaurantMenuSections,
  getRestaurantOffers,
  MenuFilterState,
} from '@/services';
import { useCartStore, useConnectionStore } from '@/stores';
import { colors, radius, spacing } from '@/theme';

export default function WebRestaurantDetailsScreen() {
  const connected = useConnectionStore((s) => s.operatingMode === 'connected');
  const { id } = useLocalSearchParams<{ id: string }>();

  if (connected) {
    return <ConnectedRedirect href={{ pathname: '/connected', params: { restaurant: id } }} />;
  }

  return <WebRestaurantMenuContent restaurantId={id ?? ''} />;
}

function WebRestaurantMenuContent({ restaurantId }: { restaurantId: string }) {
  const { width } = useWindowDimensions();
  const { palette } = useAppTheme();
  const isDesktop = width >= 960;

  const restaurant = useMemo(
    () => demoRepository.getRestaurantById(restaurantId),
    [restaurantId],
  );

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

  const cartItems = useCartStore((s) => s.items);
  const activeRestaurantId = useCartStore((s) => s.activeRestaurantId);
  const tryAddItem = useCartStore((s) => s.tryAddItem);
  const incrementLine = useCartStore((s) => s.incrementLine);
  const decrementLine = useCartStore((s) => s.decrementLine);
  const replaceCartWithItem = useCartStore((s) => s.replaceCartWithItem);

  const sections = useMemo(() => {
    if (!restaurant) return [];
    return getRestaurantMenuSections(restaurant.id, menuQuery, menuFilters);
  }, [restaurant, menuQuery, menuFilters]);

  const offers = useMemo(
    () => (restaurant ? getRestaurantOffers(restaurant) : []),
    [restaurant],
  );

  const itemQuantities = useMemo(() => {
    const map = new Map<string, { totalQty: number; lastLineId?: string }>();
    for (const line of cartItems) {
      const existing = map.get(line.foodItem.id);
      map.set(line.foodItem.id, {
        totalQty: (existing?.totalQty ?? 0) + line.quantity,
        lastLineId: line.id,
      });
    }
    return map;
  }, [cartItems]);

  const cartSubtotal = useMemo(
    () => cartItems.reduce((sum, l) => sum + l.lineTotal, 0),
    [cartItems],
  );

  const cartCount = useMemo(
    () => cartItems.reduce((sum, l) => sum + l.quantity, 0),
    [cartItems],
  );

  if (!restaurant) {
    return (
      <WebShell maxWidth={webLayout.maxWidthStandard}>
        <View style={styles.notFoundBox}>
          <AppText variant="h2" color={palette.text.primary}>
            Restaurant not found
          </AppText>
          <AppButton label="Back to Campus Home" onPress={() => router.replace('/home')} />
        </View>
      </WebShell>
    );
  }

  const handleAddPress = (item: FoodItem) => {
    if (item.customizationAvailable) {
      setCustomizingItem(item);
      return;
    }
    const result = tryAddItem(item, [], 1);
    if (!result.added && result.reason === 'different_restaurant') {
      const existingRest = result.conflictRestaurantId
        ? demoRepository.getRestaurantById(result.conflictRestaurantId)?.name
        : undefined;
      setConflictItem({
        item,
        selections: [],
        quantity: 1,
        existingRestaurantName: existingRest ?? 'another kitchen',
      });
    }
  };

  const toggleSection = (catId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const vegActive = menuFilters.dietaryTypes.includes('veg');
  const nonVegActive = menuFilters.dietaryTypes.includes('non_veg');

  return (
    <WebShell maxWidth={webLayout.maxWidthStandard}>
      {/* Breadcrumb */}
      <View style={styles.breadcrumbRow}>
        <Pressable onPress={() => router.push('/home')}>
          <AppText variant="caption" color={palette.text.tertiary}>
            Home
          </AppText>
        </Pressable>
        <AppText variant="caption" color={palette.text.tertiary}>
          /
        </AppText>
        <AppText variant="caption" color={palette.text.tertiary}>
          {restaurant.locality ?? 'Campus'}
        </AppText>
        <AppText variant="caption" color={palette.text.tertiary}>
          /
        </AppText>
        <AppText variant="caption" color={palette.text.primary} style={styles.bold}>
          {restaurant.name}
        </AppText>
      </View>

      {/* Swiggy-style Restaurant Info Card */}
      <View
        style={[
          styles.restaurantHeroCard,
          { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
          webShadows.card,
        ]}
      >
        <View style={styles.heroTopRow}>
          <View style={styles.heroTitleCol}>
            <AppText variant="h1" color={palette.text.primary} style={styles.restName}>
              {restaurant.name}
            </AppText>
            <AppText variant="bodySmall" color={palette.text.secondary}>
              {restaurant.cuisines.join(', ')}
            </AppText>
            <AppText variant="caption" color={palette.text.tertiary}>
              {restaurant.locality ?? restaurant.branch.branchName} • {restaurant.etaMinutesMin}–
              {restaurant.etaMinutesMax} mins • ₹{restaurant.costForTwo} for two
            </AppText>
          </View>

          <View style={[styles.ratingBox, { borderColor: palette.border.subtle }]}>
            <View style={styles.ratingScoreRow}>
              <Ionicons name="star" size={16} color={colors.status.success} />
              <AppText variant="body" color={colors.status.success} style={styles.bold}>
                {restaurant.rating.toFixed(1)}
              </AppText>
            </View>
            <View style={[styles.ratingDivider, { backgroundColor: palette.border.subtle }]} />
            <AppText variant="badge" color={palette.text.tertiary}>
              {restaurant.ratingCountLabel}
            </AppText>
          </View>
        </View>

        {offers.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dealsRow}
          >
            {offers.map((offer) => (
              <View
                key={offer.id}
                style={[
                  styles.dealPill,
                  {
                    backgroundColor: colors.background.warmTint,
                    borderColor: colors.brand.primaryTintStrong,
                  },
                ]}
              >
                <Ionicons name="pricetag" size={16} color={colors.brand.primary} />
                <View>
                  <AppText variant="captionBold" color={palette.text.primary} style={styles.bold}>
                    {offer.title}
                  </AppText>
                  <AppText variant="badge" color={palette.text.tertiary}>
                    USE CODE {offer.code}
                  </AppText>
                </View>
              </View>
            ))}
          </ScrollView>
        ) : null}
      </View>

      {/* Main 2-Column Content */}
      <View style={[styles.twoCol, !isDesktop && styles.twoColStacked]}>
        {/* Left/Center: Menu Search, Filters & Dish Accordions */}
        <View style={styles.menuColumn}>
          <View
            style={[
              styles.menuSearchBar,
              { backgroundColor: palette.surface.muted, borderColor: palette.border.subtle },
            ]}
          >
            <Ionicons name="search" size={18} color={palette.text.tertiary} />
            <TextInput
              value={menuQuery}
              onChangeText={setMenuQuery}
              placeholder={`Search in ${restaurant.name}...`}
              placeholderTextColor={palette.text.tertiary}
              style={[styles.menuSearchInput, { color: palette.text.primary }]}
            />
            {menuQuery ? (
              <Pressable onPress={() => setMenuQuery('')}>
                <Ionicons name="close-circle" size={18} color={palette.text.tertiary} />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.dietaryRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                setMenuFilters((f) => ({
                  ...f,
                  dietaryTypes: vegActive
                    ? f.dietaryTypes.filter((d) => d !== 'veg')
                    : ['veg'],
                }))
              }
              style={[
                styles.dietChip,
                {
                  backgroundColor: vegActive ? colors.status.successBg : palette.surface.card,
                  borderColor: vegActive ? colors.status.success : palette.border.default,
                },
              ]}
            >
              <AppText variant="captionBold" color={vegActive ? colors.status.successDark : palette.text.primary}>
                Pure Veg
              </AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                setMenuFilters((f) => ({
                  ...f,
                  dietaryTypes: nonVegActive
                    ? f.dietaryTypes.filter((d) => d !== 'non_veg')
                    : ['non_veg'],
                }))
              }
              style={[
                styles.dietChip,
                {
                  backgroundColor: nonVegActive ? colors.status.errorBg : palette.surface.card,
                  borderColor: nonVegActive ? colors.status.error : palette.border.default,
                },
              ]}
            >
              <AppText variant="captionBold" color={nonVegActive ? colors.status.error : palette.text.primary}>
                Non-Veg
              </AppText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                setMenuFilters((f) => ({ ...f, bestsellersOnly: !f.bestsellersOnly }))
              }
              style={[
                styles.dietChip,
                {
                  backgroundColor: menuFilters.bestsellersOnly
                    ? colors.brand.primaryTint
                    : palette.surface.card,
                  borderColor: menuFilters.bestsellersOnly
                    ? colors.brand.primary
                    : palette.border.default,
                },
              ]}
            >
              <AppText
                variant="captionBold"
                color={menuFilters.bestsellersOnly ? colors.brand.primaryDark : palette.text.primary}
              >
                Bestsellers
              </AppText>
            </Pressable>
          </View>

          {sections.map((section) => {
            const collapsed = collapsedIds.has(section.categoryId);
            return (
              <View
                key={section.categoryId}
                style={[styles.sectionBlock, { borderBottomColor: palette.border.subtle }]}
              >
                <Pressable
                  accessibilityRole="button"
                  onPress={() => toggleSection(section.categoryId)}
                  style={styles.sectionHeader}
                >
                  <AppText variant="h3" color={palette.text.primary} style={styles.bold}>
                    {section.title} ({section.data.length})
                  </AppText>
                  <Ionicons
                    name={collapsed ? 'chevron-down' : 'chevron-up'}
                    size={20}
                    color={palette.text.secondary}
                  />
                </Pressable>

                {!collapsed
                  ? section.data.map((item) => {
                      const qtyInfo = itemQuantities.get(item.id);
                      const qty = qtyInfo?.totalQty ?? 0;
                      const vegColor =
                        item.dietaryType === 'veg'
                          ? colors.dietary.veg
                          : item.dietaryType === 'egg'
                            ? colors.dietary.egg
                            : colors.dietary.nonVeg;

                      return (
                        <View
                          key={item.id}
                          style={[styles.dishRow, { borderTopColor: palette.border.subtle }]}
                        >
                          <View style={styles.dishInfo}>
                            <View style={styles.dishFlags}>
                              <View style={[styles.dietSquare, { borderColor: vegColor }]}>
                                <View style={[styles.dietDot, { backgroundColor: vegColor }]} />
                              </View>
                              {item.isBestseller ? (
                                <View style={styles.bestsellerTag}>
                                  <Ionicons name="star" size={11} color={colors.brand.primary} />
                                  <AppText variant="badge" color={colors.brand.primaryDark} style={styles.bold}>
                                    Bestseller
                                  </AppText>
                                </View>
                              ) : null}
                            </View>

                            <AppText variant="body" color={palette.text.primary} style={styles.dishName}>
                              {item.name}
                            </AppText>
                            <AppText variant="captionBold" color={palette.text.primary} style={styles.bold}>
                              ₹{item.price}
                            </AppText>
                            {item.description ? (
                              <AppText
                                variant="bodySmall"
                                color={palette.text.secondary}
                                numberOfLines={2}
                                style={styles.dishDesc}
                              >
                                {item.description}
                              </AppText>
                            ) : null}
                          </View>

                          <View style={styles.dishRight}>
                            <View style={styles.dishThumb}>
                              <FoodImage uri={item.imageUrl} aspectRatio={1} borderRadius={radius.lg} />
                            </View>
                            {qty > 0 && qtyInfo?.lastLineId ? (
                              <View style={[styles.qtyStepper, webShadows.card]}>
                                <Pressable
                                  accessibilityRole="button"
                                  onPress={() => decrementLine(qtyInfo.lastLineId!)}
                                  style={styles.stepperBtn}
                                >
                                  <AppText variant="captionBold" color={colors.status.success} style={styles.bold}>
                                    −
                                  </AppText>
                                </Pressable>
                                <AppText variant="captionBold" color={colors.status.success} style={styles.bold}>
                                  {qty}
                                </AppText>
                                <Pressable
                                  accessibilityRole="button"
                                  onPress={() =>
                                    item.customizationAvailable
                                      ? setCustomizingItem(item)
                                      : incrementLine(qtyInfo.lastLineId!)
                                  }
                                  style={styles.stepperBtn}
                                >
                                  <AppText variant="captionBold" color={colors.status.success} style={styles.bold}>
                                    +
                                  </AppText>
                                </Pressable>
                              </View>
                            ) : (
                              <Pressable
                                accessibilityRole="button"
                                onPress={() => handleAddPress(item)}
                                style={[
                                  styles.addBtn,
                                  webShadows.card,
                                  webTransition('transform, background-color', 150),
                                ]}
                              >
                                <AppText variant="captionBold" color={colors.status.success} style={styles.addBtnText}>
                                  ADD
                                </AppText>
                              </Pressable>
                            )}
                            {item.customizationAvailable ? (
                              <AppText variant="badge" color={palette.text.tertiary}>
                                Customisable
                              </AppText>
                            ) : null}
                          </View>
                        </View>
                      );
                    })
                  : null}
              </View>
            );
          })}
        </View>

        {/* Right Sidebar: Live Mini Cart */}
        <View style={styles.sidebarCol}>
          <View
            style={[
              styles.sidebarCard,
              { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
              webShadows.stickyPanel,
            ]}
          >
            <AppText variant="h3" color={palette.text.primary} style={styles.bold}>
              Your Cart
            </AppText>
            {cartCount === 0 ? (
              <View style={styles.emptyCartMini}>
                <Ionicons name="bag-outline" size={32} color={palette.text.tertiary} />
                <AppText variant="bodySmall" color={palette.text.secondary} style={styles.centerText}>
                  Good food is always cooking! Add dishes from the menu to start your order.
                </AppText>
              </View>
            ) : (
              <View style={styles.miniCartBody}>
                {activeRestaurantId && activeRestaurantId !== restaurant.id ? (
                  <AppText variant="caption" color={colors.brand.primaryDark}>
                    Items from another kitchen are currently in your cart.
                  </AppText>
                ) : null}
                {cartItems.map((line) => (
                  <View key={line.id} style={styles.miniCartLine}>
                    <AppText
                      variant="bodySmall"
                      color={palette.text.primary}
                      numberOfLines={1}
                      style={styles.miniCartName}
                    >
                      {line.foodItem.name}
                    </AppText>
                    <AppText variant="captionBold" color={palette.text.primary}>
                      {line.quantity} × ₹{line.unitPrice}
                    </AppText>
                  </View>
                ))}
                <View style={[styles.miniDivider, { backgroundColor: palette.border.subtle }]} />
                <View style={styles.miniTotalRow}>
                  <AppText variant="captionBold" color={palette.text.primary} style={styles.bold}>
                    Subtotal ({cartCount} {cartCount === 1 ? 'item' : 'items'})
                  </AppText>
                  <AppText variant="h3" color={palette.text.primary} style={styles.bold}>
                    ₹{cartSubtotal}
                  </AppText>
                </View>
                <AppButton
                  label="Proceed to Checkout"
                  onPress={() => router.push('/checkout')}
                />
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push('/cart')}
                  style={styles.viewFullCartLink}
                >
                  <AppText variant="captionBold" color={colors.brand.primary}>
                    Open Full Cart
                  </AppText>
                </Pressable>
              </View>
            )}
          </View>
        </View>
      </View>

      <FoodCustomizationSheet
        visible={Boolean(customizingItem)}
        item={customizingItem}
        onClose={() => setCustomizingItem(null)}
        onConfirmAdd={(item, selections, qty) => {
          const result = tryAddItem(item, selections, qty);
          setCustomizingItem(null);
          if (!result.added && result.reason === 'different_restaurant') {
            const existingRest = result.conflictRestaurantId
              ? demoRepository.getRestaurantById(result.conflictRestaurantId)?.name
              : undefined;
            setConflictItem({
              item,
              selections,
              quantity: qty,
              existingRestaurantName: existingRest ?? 'another kitchen',
            });
          }
        }}
      />

      <BottomSheet
        visible={Boolean(conflictItem)}
        onClose={() => setConflictItem(null)}
        title="Replace cart items?"
      >
        <View style={styles.conflictBox}>
          <AppText variant="body" color={palette.text.secondary}>
            Your cart already has items from {conflictItem?.existingRestaurantName}. Replace them
            with {conflictItem?.item.name} from {restaurant.name}?
          </AppText>
          <View style={styles.conflictActions}>
            <AppButton
              label="Cancel"
              variant="secondary"
              onPress={() => setConflictItem(null)}
            />
            <AppButton
              label="Replace & Add"
              onPress={() => {
                if (conflictItem) {
                  replaceCartWithItem(
                    conflictItem.item,
                    conflictItem.selections ?? [],
                    conflictItem.quantity ?? 1,
                  );
                }
                setConflictItem(null);
              }}
            />
          </View>
        </View>
      </BottomSheet>
    </WebShell>
  );
}

const styles = StyleSheet.create({
  breadcrumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
  },
  bold: {
    fontWeight: '700',
  },
  notFoundBox: {
    alignItems: 'center',
    paddingVertical: 64,
    gap: 16,
  },
  restaurantHeroCard: {
    borderRadius: radius.xxl,
    borderWidth: 1,
    padding: 22,
    marginBottom: 24,
    gap: 16,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 16,
  },
  heroTitleCol: {
    flex: 1,
    gap: 4,
  },
  restName: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  ratingBox: {
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'center',
    gap: 4,
  },
  ratingScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingDivider: {
    height: 1,
    width: '100%',
  },
  dealsRow: {
    gap: 12,
  },
  dealPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  twoCol: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 28,
  },
  twoColStacked: {
    flexDirection: 'column',
  },
  menuColumn: {
    flex: 1.9,
    width: '100%',
    gap: 16,
  },
  menuSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  menuSearchInput: {
    flex: 1,
    fontSize: 15,
    // @ts-expect-error web outline
    outlineStyle: 'none',
  },
  dietaryRow: {
    flexDirection: 'row',
    gap: 10,
    flexWrap: 'wrap',
  },
  dietChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  sectionBlock: {
    borderBottomWidth: 6,
    paddingBottom: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  dishRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 18,
    borderTopWidth: 1,
    gap: 18,
  },
  dishInfo: {
    flex: 1,
    gap: 5,
  },
  dishFlags: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dietSquare: {
    width: 15,
    height: 15,
    borderWidth: 1.5,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dietDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  bestsellerTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  dishName: {
    fontSize: 16,
    fontWeight: '700',
  },
  dishDesc: {
    marginTop: 2,
    lineHeight: 18,
  },
  dishRight: {
    width: 118,
    alignItems: 'center',
    gap: 6,
  },
  dishThumb: {
    width: 118,
    height: 104,
    overflow: 'hidden',
  },
  addBtn: {
    marginTop: -20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D4D5D9',
    borderRadius: radius.md,
    paddingHorizontal: 24,
    paddingVertical: 7,
  },
  addBtnText: {
    fontWeight: '800',
    fontSize: 14,
  },
  qtyStepper: {
    marginTop: -20,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#D4D5D9',
    borderRadius: radius.md,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 14,
  },
  stepperBtn: {
    paddingHorizontal: 4,
  },
  sidebarCol: {
    flex: 1,
    minWidth: 280,
    width: '100%',
  },
  sidebarCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
  emptyCartMini: {
    alignItems: 'center',
    paddingVertical: 28,
    gap: 10,
  },
  centerText: {
    textAlign: 'center',
  },
  miniCartBody: {
    gap: 10,
  },
  miniCartLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  miniCartName: {
    flex: 1,
  },
  miniDivider: {
    height: 1,
    marginVertical: 4,
  },
  miniTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  viewFullCartLink: {
    alignSelf: 'center',
    paddingVertical: 4,
  },
  conflictBox: {
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  conflictActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'flex-end',
  },
});
