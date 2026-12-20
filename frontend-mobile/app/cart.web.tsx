import { Redirect as ConnectedRedirect, router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import {
  AppButton,
  AppText,
  BillDetails,
  CartItemCard,
  CartRecommendations,
  CartRestaurantHeader,
  CookingInstructions,
  CouponCard,
  CouponSelectionSheet,
  DeliveryInstructions,
  EmptyCart,
  FoodCustomizationSheet,
  SavingsCelebration,
  SavingsSummaryBanner,
  UndoSnackbar,
} from '@/components';
import { WebShell, webLayout, webShadows } from '@/components/web';
import { useAppTheme } from '@/hooks';
import { CustomizedCartItem, FoodItem } from '@/models';
import { calculateCartBill, demoRepository, validateCartForCheckout } from '@/services';
import { useCartStore, useConnectionStore } from '@/stores';
import { colors, radius } from '@/theme';

export default function WebCartScreen() {
  const connected = useConnectionStore((s) => s.operatingMode === 'connected');
  if (connected) return <ConnectedRedirect href="/connected?screen=cart" />;
  return <WebCartContent />;
}

function WebCartContent() {
  const { width } = useWindowDimensions();
  const { palette } = useAppTheme();
  const isDesktop = width >= 900;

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
    clearCart,
    applyCoupon,
    removeCoupon,
    setCookingInstructions,
    updateDeliveryDraft,
  } = useCartStore();

  const [couponSheetVisible, setCouponSheetVisible] = useState(false);
  const [editingLine, setEditingLine] = useState<CustomizedCartItem | null>(null);
  const [customizingNewItem, setCustomizingNewItem] = useState<FoodItem | null>(null);
  const [removedLine, setRemovedLine] = useState<CustomizedCartItem | null>(null);
  const [celebrationDismissed, setCelebrationDismissed] = useState(false);

  const restaurant = useMemo(
    () => (activeRestaurantId ? demoRepository.getRestaurantById(activeRestaurantId) : undefined),
    [activeRestaurantId],
  );

  const bill = useMemo(
    () => calculateCartBill(items, appliedCoupon, activeRestaurantId),
    [items, appliedCoupon, activeRestaurantId],
  );

  const validation = useMemo(
    () => validateCartForCheckout(items, activeRestaurantId, appliedCoupon),
    [items, activeRestaurantId, appliedCoupon],
  );

  const recommendations = useMemo(() => {
    if (!activeRestaurantId) return [];
    const inCartIds = new Set(items.map((i) => i.foodItem.id));
    return demoRepository
      .getFoodItems(activeRestaurantId)
      .filter((item) => item.isAvailable && !inCartIds.has(item.id))
      .slice(0, 6);
  }, [activeRestaurantId, items]);

  if (items.length === 0) {
    return (
      <WebShell maxWidth={webLayout.maxWidthNarrow}>
        <View style={styles.emptyWrap}>
          <EmptyCart
            onBrowseFood={() => router.replace('/(tabs)/food')}
            onExploreHome={() => router.replace('/(tabs)/home')}
          />
        </View>
        <UndoSnackbar
          visible={removedLine !== null}
          message={removedLine ? `Removed ${removedLine.foodItem.name}` : ''}
          onUndo={() => {
            if (removedLine) {
              tryAddItem(removedLine.foodItem, removedLine.selections, removedLine.quantity);
            }
            setRemovedLine(null);
          }}
          onDismiss={() => setRemovedLine(null)}
        />
      </WebShell>
    );
  }

  return (
    <WebShell maxWidth={webLayout.maxWidthStandard}>
      <View style={styles.headerRow}>
        <View>
          <AppText variant="h1" color={palette.text.primary} style={styles.title}>
            Your Cart
          </AppText>
          <AppText variant="bodySmall" color={palette.text.secondary}>
            Review items, apply campus offers, and proceed to checkout
          </AppText>
        </View>
        <AppButton label="Clear Cart" variant="secondary" onPress={clearCart} />
      </View>

      <View style={[styles.twoCol, !isDesktop && styles.twoColStacked]}>
        <View style={styles.leftCol}>
          {restaurant ? (
            <CartRestaurantHeader
              restaurant={restaurant}
              onAddMoreItems={(restId) => router.push(`/restaurant/${restId}`)}
            />
          ) : null}

          <View style={styles.itemsList}>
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

          <CookingInstructions value={cookingInstructions} onChangeText={setCookingInstructions} />
          <DeliveryInstructions
            value={deliveryDraft.deliveryInstructions ?? ''}
            onChangeText={(text) => updateDeliveryDraft({ deliveryInstructions: text })}
          />

          {recommendations.length > 0 ? (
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
          ) : null}
        </View>

        <View style={styles.rightCol}>
          <View
            style={[
              styles.stickyBox,
              { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
              webShadows.stickyPanel,
            ]}
          >
            <CouponCard
              appliedCoupon={appliedCoupon}
              discountAmount={bill.couponDiscount}
              onOpenCoupons={() => setCouponSheetVisible(true)}
              onRemoveCoupon={() => {
                removeCoupon();
                setCelebrationDismissed(false);
              }}
            />

            {bill.couponDiscount > 0 ? (
              <SavingsSummaryBanner couponSavings={bill.couponDiscount} poolingSavings={0} />
            ) : null}

            <BillDetails bill={bill} />

            {!validation.valid ? (
              <View style={styles.validationBanner}>
                {validation.errors.map((err) => (
                  <AppText key={err} variant="caption" color={colors.status.error}>
                    • {err}
                  </AppText>
                ))}
              </View>
            ) : null}

            <AppButton
              label={`Proceed to Checkout • ₹${bill.totalPayable}`}
              disabled={!validation.valid}
              onPress={() => router.push('/checkout')}
            />
          </View>
        </View>
      </View>

      <CouponSelectionSheet
        visible={couponSheetVisible}
        subtotal={bill.itemSubtotal + bill.customizationTotal}
        restaurantId={activeRestaurantId}
        appliedCoupon={appliedCoupon}
        onClose={() => setCouponSheetVisible(false)}
        onApplyCoupon={(coupon) => {
          applyCoupon(coupon);
          setCelebrationDismissed(false);
          setCouponSheetVisible(false);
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

      <SavingsCelebration
        visible={bill.couponDiscount > 0 && !celebrationDismissed}
        savingsAmount={bill.couponDiscount}
        couponCode={appliedCoupon?.code ?? ''}
        onDismiss={() => setCelebrationDismissed(true)}
      />

      <UndoSnackbar
        visible={removedLine !== null}
        message={removedLine ? `Removed ${removedLine.foodItem.name}` : ''}
        onUndo={() => {
          if (removedLine) {
            tryAddItem(removedLine.foodItem, removedLine.selections, removedLine.quantity);
          }
          setRemovedLine(null);
        }}
        onDismiss={() => setRemovedLine(null)}
      />
    </WebShell>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 22,
    gap: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  emptyWrap: {
    paddingVertical: 48,
  },
  twoCol: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 28,
  },
  twoColStacked: {
    flexDirection: 'column',
  },
  leftCol: {
    flex: 1.55,
    width: '100%',
    gap: 16,
  },
  itemsList: {
    gap: 12,
  },
  rightCol: {
    flex: 1,
    minWidth: 300,
    width: '100%',
  },
  stickyBox: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  validationBanner: {
    backgroundColor: colors.status.errorBg,
    borderRadius: radius.md,
    padding: 10,
    gap: 4,
  },
});
