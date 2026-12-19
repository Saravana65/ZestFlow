import { Redirect as ConnectedRedirect } from 'expo-router';
import { useConnectionStore as useCheckoutMode } from '@/stores/useConnectionStore';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  AnimatedPressable,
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
import { CustomizedCartItem, FoodItem } from '@/models';
import {
  calculateCartBill,
  demoRepository,
  validateCartForCheckout,
} from '@/services';
import { useAppTheme, useResponsive } from '@/hooks';
import { useCartStore, useLocationStore } from '@/stores';
import { colors, iconSizes, layout, radius, spacing } from '@/theme';

export default function CartScreen() {
  const connected = useCheckoutMode(s=>s.operatingMode==='connected');
  
  if (connected) return <ConnectedRedirect href="/connected?screen=cart" />;
  return <LegacyScreen />;
}

function LegacyScreen() {
  const { palette, isDark } = useAppTheme();
  const { isWide, narrowMaxWidth } = useResponsive();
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

  const restaurant = activeRestaurantId
    ? demoRepository.getRestaurantById(activeRestaurantId)
    : undefined;

  const bill = useMemo(
    () => calculateCartBill(items, appliedCoupon, activeRestaurantId),
    [activeRestaurantId, appliedCoupon, items],
  );

  const validation = useMemo(
    () => validateCartForCheckout(items, activeRestaurantId, appliedCoupon),
    [activeRestaurantId, appliedCoupon, items],
  );

  const recommendations = useMemo(() => {
    if (!activeRestaurantId) return [];
    const inCartIds = new Set(items.map((i) => i.foodItem.id));
    return demoRepository
      .getFoodItems(activeRestaurantId)
      .filter((item) => item.isAvailable && !inCartIds.has(item.id))
      .slice(0, 6);
  }, [activeRestaurantId, items]);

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
