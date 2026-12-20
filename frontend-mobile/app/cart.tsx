import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AnimatedPressable,
  AppButton,
  AppText,
  BillDetails,
  CartCheckoutBar,
  CartItemCard,
  CartRecommendations,
  CartRestaurantHeader,
  CookingInstructions,
  CouponCard,
  CouponSelectionSheet,
  DeliveryInstructions,
  EmptyCart,
  FoodCustomizationSheet,
  HoldToConfirmButton,
  IconButton,
  SavingsCelebration,
  SavingsSummaryBanner,
  StagedFocusContainer,
  UndoSnackbar,
} from '@/components';
import { CustomizedCartItem, DemoCoupon, FoodItem, Restaurant } from '@/models';
import {
  buildConnectedCoupons,
  calculateCartBill,
  connectedCatalogueRepository,
  demoRepository,
  formatConnectedError,
  mapCartToCustomerCart,
  mapQuoteToCartBillBreakdown,
  validateCartForCheckout,
} from '@/services';
import { customerOrders, Quote } from '@/services/repositories/customerOrders';
import { useAppTheme, useResponsive } from '@/hooks';
import { useCartStore, useConnectionStore, useLocationStore } from '@/stores';
import { colors, iconSizes, layout, radius, spacing } from '@/theme';

export default function CartScreen() {
  const { palette, isDark } = useAppTheme();
  const { isWide, narrowMaxWidth } = useResponsive();
  const operatingMode = useConnectionStore((s) => s.operatingMode);
  const {
    items,
    activeRestaurantId,
    appliedCoupon,
    cookingInstructions,
    deliveryDraft,
    tryAddItem,
    updateCartLine,
    incrementLine,
    decrementLine,
    removeLine,
    applyCoupon,
    removeCoupon,
    setCookingInstructions,
    updateDeliveryDraft,
    clearCart,
    getTotalItems,
  } = useCartStore();

  const selectedLocation = useLocationStore((s) => s.selectedLocation);

  const [couponSheetVisible, setCouponSheetVisible] = useState(false);
  const [editingLine, setEditingLine] = useState<CustomizedCartItem | null>(null);
  const [customizingNewItem, setCustomizingNewItem] = useState<FoodItem | null>(null);
  const [removedLine, setRemovedLine] = useState<CustomizedCartItem | null>(null);
  const [celebrationDismissed, setCelebrationDismissed] = useState(false);

  const [connectedDetail, setConnectedDetail] = useState<{
    restaurant: Restaurant;
    menu: FoodItem[];
  } | null>(null);
  const [connectedCoupons, setConnectedCoupons] = useState<DemoCoupon[] | undefined>(undefined);
  const [connectedQuote, setConnectedQuote] = useState<Quote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteRetryTick, setQuoteRetryTick] = useState(0);

  useEffect(() => {
    if (operatingMode !== 'connected' || !activeRestaurantId) {
      setConnectedDetail(null);
      return;
    }
    const controller = new AbortController();
    connectedCatalogueRepository
      .getRestaurantDetail(activeRestaurantId, controller.signal)
      .then((detail) => {
        if (!controller.signal.aborted) {
          setConnectedDetail({ restaurant: detail.restaurant, menu: detail.menu });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setConnectedDetail(null);
        }
      });
    return () => controller.abort();
  }, [activeRestaurantId, operatingMode]);

  useEffect(() => {
    if (operatingMode !== 'connected') {
      setConnectedCoupons(undefined);
      return;
    }
    let active = true;
    customerOrders
      .options()
      .then((opts) => {
        if (active) setConnectedCoupons(buildConnectedCoupons(opts));
      })
      .catch(() => {
        // Options will be retried when quote runs
      });
    return () => {
      active = false;
    };
  }, [operatingMode]);

  useEffect(() => {
    if (operatingMode !== 'connected') {
      setConnectedQuote(null);
      setQuoteLoading(false);
      setQuoteError(null);
      return;
    }
    if (!activeRestaurantId || items.length === 0) {
      setConnectedQuote(null);
      setQuoteLoading(false);
      setQuoteError(null);
      return;
    }
    if (!selectedLocation?.id) {
      setConnectedQuote(null);
      setQuoteLoading(false);
      setQuoteError('Select a campus delivery location to calculate server totals.');
      return;
    }

    let cancelled = false;
    setQuoteLoading(true);
    setQuoteError(null);

    const mappedCart = mapCartToCustomerCart({
      items,
      restaurantId: activeRestaurantId,
      locationId: selectedLocation.id,
      deliveryMode: 'standard',
      deliveryTiming: 'IMMEDIATE',
      couponCode: appliedCoupon?.code ?? null,
      deliveryNote: deliveryDraft.deliveryInstructions || cookingInstructions,
    });

    customerOrders
      .quote(mappedCart)
      .then((q) => {
        if (!cancelled) {
          setConnectedQuote(q);
          setQuoteLoading(false);
          setQuoteError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setConnectedQuote(null);
          setQuoteLoading(false);
          setQuoteError(formatConnectedError(err, 'Could not verify cart totals with the server.'));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeRestaurantId,
    appliedCoupon?.code,
    cookingInstructions,
    deliveryDraft.deliveryInstructions,
    items,
    operatingMode,
    quoteRetryTick,
    selectedLocation?.id,
  ]);

  const restaurant =
    operatingMode === 'connected'
      ? connectedDetail?.restaurant
      : activeRestaurantId
        ? demoRepository.getRestaurantById(activeRestaurantId)
        : undefined;

  const bill = useMemo(() => {
    if (operatingMode === 'connected' && connectedQuote) {
      return mapQuoteToCartBillBreakdown(connectedQuote);
    }
    return calculateCartBill(items, appliedCoupon, activeRestaurantId);
  }, [activeRestaurantId, appliedCoupon, connectedQuote, items, operatingMode]);

  const validation = useMemo(() => {
    if (operatingMode === 'connected') {
      const errors: string[] = [];
      if (items.length === 0) errors.push('Your cart is empty.');
      if (!activeRestaurantId) errors.push('No active restaurant associated with the cart.');
      if (!selectedLocation?.id) {
        errors.push('Select a campus delivery location before checkout.');
      }
      if (quoteError && selectedLocation?.id) {
        errors.push(quoteError);
      }
      return {
        valid: errors.length === 0 && !quoteLoading && Boolean(connectedQuote),
        errors,
      };
    }
    return validateCartForCheckout(items, activeRestaurantId, appliedCoupon);
  }, [
    activeRestaurantId,
    appliedCoupon,
    connectedQuote,
    items,
    operatingMode,
    quoteError,
    quoteLoading,
    selectedLocation?.id,
  ]);

  const recommendations = useMemo(() => {
    if (!activeRestaurantId) return [];
    const inCartIds = new Set(items.map((i) => i.foodItem.id));
    if (operatingMode === 'connected') {
      return (connectedDetail?.menu ?? [])
        .filter((item) => item.isAvailable && !inCartIds.has(item.id))
        .slice(0, 6);
    }
    return demoRepository
      .getFoodItems(activeRestaurantId)
      .filter((item) => item.isAvailable && !inCartIds.has(item.id))
      .slice(0, 6);
  }, [activeRestaurantId, connectedDetail?.menu, items, operatingMode]);

  const totalItems = getTotalItems();

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View
        style={[
          styles.topBar,
          {
            backgroundColor: palette.surface.card,
            borderBottomColor: palette.border.subtle,
          },
        ]}
      >
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={palette.text.primary} />}
          accessibilityLabel="Go back"
          variant="ghost"
          onPress={() => router.back()}
        />
        <AppText variant="h3" color={palette.text.primary} style={styles.topTitle}>
          Your Cart
        </AppText>
        {items.length > 0 ? (
          <AnimatedPressable
            onPress={clearCart}
            hapticFeedback
            accessibilityRole="button"
            accessibilityLabel="Clear cart"
          >
            <AppText variant="captionBold" color={colors.status.error}>
              Clear
            </AppText>
          </AnimatedPressable>
        ) : null}
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            isWide ? { maxWidth: narrowMaxWidth, width: '100%', alignSelf: 'center' } : undefined,
          ]}
        >
          {items.length === 0 ? (
            <EmptyCart
              onBrowseFood={() => router.replace('/(tabs)/food')}
              onExploreHome={() => router.replace('/(tabs)/home')}
            />
          ) : (
            <View style={styles.sections}>
              {restaurant ? (
                <CartRestaurantHeader
                  restaurant={restaurant}
                  onAddMoreItems={(restId) => router.push(`/restaurant/${restId}`)}
                />
              ) : null}

              <AnimatedPressable
                onPress={() => router.push('/location')}
                hapticFeedback
                style={styles.locationCard}
              >
                <Ionicons name="location" size={iconSizes.md} color={colors.brand.primary} />
                <View style={styles.locationText}>
                  <AppText variant="captionBold" numberOfLines={1}>
                    Delivering to {selectedLocation?.label ?? 'Select campus location'}
                  </AppText>
                  <AppText variant="caption" color={colors.text.tertiary} numberOfLines={1}>
                    {selectedLocation?.buildingOrGate ?? 'Tap to choose drop point'}
                  </AppText>
                </View>
                <AppText variant="captionBold" color={colors.brand.primary}>
                  Change
                </AppText>
              </AnimatedPressable>

              <View style={styles.itemsCard}>
                {items.map((line) => (
                  <CartItemCard
                    key={line.id}
                    line={line}
                    onIncrement={incrementLine}
                    onDecrement={decrementLine}
                    onRemove={(lineId) => {
                      const target = items.find((l) => l.id === lineId) ?? null;
                      if (target) setRemovedLine(target);
                      removeLine(lineId);
                    }}
                    onEditCustomization={(targetLine) => setEditingLine(targetLine)}
                  />
                ))}
              </View>

              <CookingInstructions
                value={cookingInstructions}
                onChangeText={setCookingInstructions}
              />

              <DeliveryInstructions
                value={deliveryDraft.deliveryInstructions ?? ''}
                onChangeText={(text) =>
                  updateDeliveryDraft({ deliveryInstructions: text })
                }
              />

              <CartRecommendations
                items={recommendations}
                onPressItem={(item) => {
                  if (item.customizationAvailable) {
                    setCustomizingNewItem(item);
                  } else {
                    tryAddItem(item);
                  }
                }}
              />

              <CouponCard
                appliedCoupon={appliedCoupon}
                discountAmount={bill.couponDiscount}
                onOpenCoupons={() => setCouponSheetVisible(true)}
                onRemoveCoupon={() => {
                  removeCoupon();
                  setCelebrationDismissed(false);
                }}
              />

              {appliedCoupon && bill.couponDiscount > 0 && !celebrationDismissed ? (
                <SavingsCelebration
                  visible
                  savingsAmount={bill.couponDiscount}
                  couponCode={appliedCoupon.code}
                  onDismiss={() => setCelebrationDismissed(true)}
                />
              ) : bill.couponDiscount > 0 ? (
                <SavingsSummaryBanner
                  couponSavings={bill.couponDiscount}
                  poolingSavings={0}
                />
              ) : null}

              <StagedFocusContainer focused>
                <BillDetails bill={bill} />
              </StagedFocusContainer>

              <HoldToConfirmButton
                label="Hold to Clear Cart"
                holdingLabel="Clearing Cart..."
                completedLabel="Cart Cleared"
                onConfirm={clearCart}
                testID="hold-clear-cart-button"
              />

              {operatingMode === 'connected' && quoteLoading ? (
                <View style={styles.locationCard}>
                  <ActivityIndicator size="small" color={colors.brand.primary} />
                  <AppText variant="caption" color={colors.text.secondary}>
                    Verifying server quote & delivery charges…
                  </AppText>
                </View>
              ) : null}

              {operatingMode === 'connected' && quoteError ? (
                <View style={styles.validationBox} testID="cart-connected-quote-error">
                  <AppText variant="captionBold" color={colors.status.error}>
                    {quoteError}
                  </AppText>
                  {selectedLocation?.id ? (
                    <AppButton
                      label="Retry Server Quote"
                      size="sm"
                      variant="outline"
                      onPress={() => setQuoteRetryTick((n) => n + 1)}
                    />
                  ) : (
                    <AppButton
                      label="Select Campus Location"
                      size="sm"
                      variant="outline"
                      onPress={() => router.push('/location')}
                    />
                  )}
                </View>
              ) : null}

              {!validation.valid ? (
                <View style={styles.validationBox}>
                  {validation.errors.map((err) => (
                    <AppText key={err} variant="captionBold" color={colors.status.error}>
                      • {err}
                    </AppText>
                  ))}
                </View>
              ) : null}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {items.length > 0 ? (
        <CartCheckoutBar
          totalPayable={bill.totalPayable}
          totalItems={totalItems}
          disabled={!validation.valid}
          onProceedToCheckout={() => router.push('/checkout')}
        />
      ) : null}

      <CouponSelectionSheet
        visible={couponSheetVisible}
        subtotal={bill.itemSubtotal + bill.customizationTotal}
        restaurantId={activeRestaurantId}
        appliedCoupon={appliedCoupon}
        coupons={connectedCoupons}
        onClose={() => setCouponSheetVisible(false)}
        onApplyCoupon={(coupon) => {
          applyCoupon(coupon);
          setCelebrationDismissed(false);
        }}
      />

      <FoodCustomizationSheet
        visible={editingLine !== null || customizingNewItem !== null}
        item={editingLine?.foodItem ?? customizingNewItem}
        editingLine={editingLine}
        onClose={() => {
          setEditingLine(null);
          setCustomizingNewItem(null);
        }}
        onConfirmAdd={(item, selections, qty) => {
          tryAddItem(item, selections, qty);
          setCustomizingNewItem(null);
        }}
        onConfirmEdit={(lineId, selections, qty) => {
          updateCartLine(lineId, selections, qty);
          setEditingLine(null);
        }}
      />

      <UndoSnackbar
        visible={removedLine !== null}
        message={
          removedLine
            ? `${removedLine.foodItem.name} removed from cart.`
            : 'Item removed from cart.'
        }
        onUndo={() => {
          if (removedLine) {
            tryAddItem(
              removedLine.foodItem,
              removedLine.selections,
              removedLine.quantity,
            );
          }
          setRemovedLine(null);
        }}
        onDismiss={() => setRemovedLine(null)}
        testID="cart-undo-snackbar"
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    backgroundColor: colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
    gap: spacing.xs,
  },
  topTitle: {
    flex: 1,
  },
  scrollContent: {
    padding: layout.screenHorizontal,
    paddingBottom: spacing.xxl,
  },
  sections: {
    gap: spacing.base,
  },
  locationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.primary,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: spacing.md,
    gap: spacing.sm,
  },
  locationText: {
    flex: 1,
    gap: spacing.xxs,
  },
  itemsCard: {
    backgroundColor: colors.background.primary,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    paddingHorizontal: spacing.md,
  },
  validationBox: {
    backgroundColor: colors.status.errorBg,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xxs,
  },
});
