import { Ionicons } from '@expo/vector-icons';
import { Redirect as ConnectedRedirect, router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import {
  AppButton,
  AppText,
  BillDetails,
  CampusPoolInfoSheet,
  CheckoutOrderSummary,
  CookingInstructions,
  CouponCard,
  CouponSelectionSheet,
  DeliveryAddressCard,
  DeliveryEstimateCard,
  DeliveryInstructions,
  DeliveryPreferenceCard,
  DeliveryTimingCard,
  PaymentMethodCard,
  PaymentSelectionSheet,
  PoolingETAComparison,
  PoolingEligibilityMessage,
  PoolingSavingsBanner,
  SavingsCelebration,
  SavingsSummaryBanner,
  ScheduleDeliverySheet,
  SchedulingEligibilityMessage,
  TimelyOrderingInfoSheet,
} from '@/components';
import { WebShell, webLayout, webShadows } from '@/components/web';
import { useAppTheme, useHaptics } from '@/hooks';
import {
  calculateCartBill,
  demoPoolingService,
  demoRepository,
  demoSchedulingService,
  placeSimulatedOrder,
  validateCheckout,
} from '@/services';
import {
  useCartStore,
  useCheckoutStore,
  useConnectionStore,
  useLocationStore,
  useOrderStore,
} from '@/stores';
import { colors, radius } from '@/theme';

export default function WebCheckoutScreen() {
  const connected = useConnectionStore((s) => s.operatingMode === 'connected');
  if (connected) return <ConnectedRedirect href="/connected?screen=cart" />;
  return <WebCheckoutContent />;
}

function WebCheckoutContent() {
  const { width } = useWindowDimensions();
  const { palette } = useAppTheme();
  const { success } = useHaptics();
  const isDesktop = width >= 920;

  const [couponSheetVisible, setCouponSheetVisible] = useState(false);
  const [paymentSheetVisible, setPaymentSheetVisible] = useState(false);
  const [poolInfoVisible, setPoolInfoVisible] = useState(false);
  const [scheduleSheetVisible, setScheduleSheetVisible] = useState(false);
  const [timelyInfoVisible, setTimelyInfoVisible] = useState(false);
  const [celebrationDismissed, setCelebrationDismissed] = useState(false);

  const items = useCartStore((s) => s.items);
  const activeRestaurantId = useCartStore((s) => s.activeRestaurantId);
  const appliedCoupon = useCartStore((s) => s.appliedCoupon);
  const cookingInstructions = useCartStore((s) => s.cookingInstructions);
  const deliveryDraft = useCartStore((s) => s.deliveryDraft);
  const applyCoupon = useCartStore((s) => s.applyCoupon);
  const removeCoupon = useCartStore((s) => s.removeCoupon);
  const setCookingInstructions = useCartStore((s) => s.setCookingInstructions);
  const updateDeliveryDraft = useCartStore((s) => s.updateDeliveryDraft);
  const clearCart = useCartStore((s) => s.clearCart);

  const selectedLocation = useLocationStore((s) => s.selectedLocation);
  const deliveryPreference = useLocationStore((s) => s.deliveryPreference);

  const selectedPaymentMethod = useCheckoutStore((s) => s.selectedPaymentMethod);
  const deliveryMode = useCheckoutStore((s) => s.deliveryMode);
  const deliveryTiming = useCheckoutStore((s) => s.deliveryTiming);
  const checkoutStatus = useCheckoutStore((s) => s.checkoutStatus);
  const lastError = useCheckoutStore((s) => s.lastError);
  const simulationScenario = useCheckoutStore((s) => s.simulationScenario);
  const poolingQuote = useCheckoutStore((s) => s.poolingQuote);
  const poolingScenarioOverride = useCheckoutStore((s) => s.poolingScenarioOverride);
  const needsPoolingReview = useCheckoutStore((s) => s.needsPoolingReview);
  const selectedDateKey = useCheckoutStore((s) => s.selectedDateKey);
  const selectedSlotId = useCheckoutStore((s) => s.selectedSlotId);
  const requestedDeliveryIso = useCheckoutStore((s) => s.requestedDeliveryIso);
  const lunchBreakPresetId = useCheckoutStore((s) => s.lunchBreakPresetId);
  const schedulingQuote = useCheckoutStore((s) => s.schedulingQuote);
  const schedulingScenarioOverride = useCheckoutStore((s) => s.schedulingScenarioOverride);
  const needsSchedulingReview = useCheckoutStore((s) => s.needsSchedulingReview);
  const setPaymentMethod = useCheckoutStore((s) => s.setPaymentMethod);
  const setDeliveryMode = useCheckoutStore((s) => s.setDeliveryMode);
  const setDeliveryTiming = useCheckoutStore((s) => s.setDeliveryTiming);
  const setScheduledSlot = useCheckoutStore((s) => s.setScheduledSlot);
  const setCheckoutStatus = useCheckoutStore((s) => s.setCheckoutStatus);
  const setSimulationScenario = useCheckoutStore((s) => s.setSimulationScenario);
  const setLastError = useCheckoutStore((s) => s.setLastError);
  const setPoolingQuote = useCheckoutStore((s) => s.setPoolingQuote);
  const setSchedulingQuote = useCheckoutStore((s) => s.setSchedulingQuote);
  const confirmSchedulingReview = useCheckoutStore((s) => s.confirmSchedulingReview);
  const confirmPoolingReview = useCheckoutStore((s) => s.confirmPoolingReview);
  const beginAttempt = useCheckoutStore((s) => s.beginAttempt);
  const startNewAttempt = useCheckoutStore((s) => s.startNewAttempt);
  const resetAttempt = useCheckoutStore((s) => s.resetAttempt);

  const addOrder = useOrderStore((s) => s.addOrder);
  const hasOrderForAttempt = useOrderStore((s) => s.hasOrderForAttempt);
  const getBookedSlotCount = useOrderStore((s) => s.getBookedSlotCount);

  const restaurant = useMemo(
    () => (activeRestaurantId ? demoRepository.getRestaurantById(activeRestaurantId) : undefined),
    [activeRestaurantId],
  );

  useEffect(() => {
    if (checkoutStatus === 'completed' || checkoutStatus === 'failed') {
      resetAttempt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!restaurant || !selectedLocation || items.length === 0) {
      setPoolingQuote(null, false);
      return;
    }
    const nextQuote = demoPoolingService.generateQuote({
      restaurant,
      items,
      deliveryLocation: selectedLocation,
      deliveryTiming,
      requestedDeliveryIso: requestedDeliveryIso ?? undefined,
      scenarioOverride: poolingScenarioOverride,
    });
    setPoolingQuote(nextQuote, false);
  }, [
    deliveryTiming,
    items,
    poolingScenarioOverride,
    requestedDeliveryIso,
    restaurant,
    selectedLocation,
    setPoolingQuote,
  ]);

  useEffect(() => {
    if (
      deliveryTiming !== 'SCHEDULED' ||
      !restaurant ||
      !selectedLocation ||
      items.length === 0 ||
      !requestedDeliveryIso
    ) {
      setSchedulingQuote(null, false);
      return;
    }
    const bookedCount = selectedSlotId ? getBookedSlotCount(restaurant.id, selectedSlotId) : 0;
    const nextSchedQuote = demoSchedulingService.generateQuote(
      {
        restaurant,
        items,
        deliveryLocation: selectedLocation,
        deliveryMode: deliveryMode === 'campus_pool' ? 'CAMPUS_POOL' : 'STANDARD',
        requestedDeliveryIso,
        slotId: selectedSlotId ?? undefined,
        scenarioOverride: schedulingScenarioOverride,
      },
      undefined,
      bookedCount,
    );
    setSchedulingQuote(nextSchedQuote, false);
  }, [
    deliveryMode,
    deliveryTiming,
    getBookedSlotCount,
    items,
    requestedDeliveryIso,
    restaurant,
    schedulingScenarioOverride,
    selectedLocation,
    selectedSlotId,
    setSchedulingQuote,
  ]);

  const isPoolActiveAndEligible =
    deliveryMode === 'campus_pool' && poolingQuote?.eligibility === 'ELIGIBLE';

  const bill = useMemo(
    () =>
      calculateCartBill(
        items,
        appliedCoupon,
        activeRestaurantId,
        isPoolActiveAndEligible && poolingQuote
          ? { deliveryChargePaiseOverride: poolingQuote.pooledDeliveryFeePaise }
          : undefined,
      ),
    [activeRestaurantId, appliedCoupon, isPoolActiveAndEligible, items, poolingQuote],
  );

  const validation = useMemo(
    () =>
      validateCheckout({
        items,
        activeRestaurantId,
        appliedCoupon,
        deliveryLocation: selectedLocation,
        paymentMethod: selectedPaymentMethod,
        deliveryMode,
        deliveryTiming,
        poolingQuote,
        schedulingQuote,
      }),
    [
      activeRestaurantId,
      appliedCoupon,
      deliveryMode,
      deliveryTiming,
      items,
      poolingQuote,
      schedulingQuote,
      selectedLocation,
      selectedPaymentMethod,
    ],
  );

  const isBusy =
    checkoutStatus === 'validating' ||
    checkoutStatus === 'processing_payment' ||
    checkoutStatus === 'creating_order';

  const handlePlaceOrder = async () => {
    if (isBusy) return;
    if (deliveryMode === 'campus_pool' && needsPoolingReview) {
      setLastError('Your Campus Pool estimate changed. Please review and confirm before placing your order.');
      return;
    }

    setLastError(null);
    setCheckoutStatus('validating');
    const attemptId = beginAttempt();

    setCheckoutStatus('processing_payment');
    const outcome = await placeSimulatedOrder({
      submissionAttemptId: attemptId,
      items,
      activeRestaurantId,
      appliedCoupon,
      deliveryLocation: selectedLocation,
      deliveryPreference: {
        ...deliveryPreference,
        mode: deliveryMode === 'campus_pool' ? 'campus_pool' : 'standard',
        deliveryInstructions: deliveryDraft.deliveryInstructions,
        campusLocationId: selectedLocation?.id,
      },
      deliveryInstructions: deliveryDraft.deliveryInstructions,
      cookingInstructions,
      paymentMethod: selectedPaymentMethod,
      scenario: simulationScenario,
      deliveryMode,
      deliveryTiming,
      poolingQuote,
      schedulingQuote,
      existingOrderForAttempt: hasOrderForAttempt(attemptId),
      persistOrder: addOrder,
      clearCartAfterOrder: clearCart,
    });

    if (outcome.ok) {
      setCheckoutStatus('completed');
      success();
      resetAttempt();
      router.replace(`/order-confirmation/${outcome.order.id}`);
      return;
    }

    setCheckoutStatus('failed');
    setLastError(outcome.errors[0] ?? 'Unable to place simulated order.');
    if (outcome.stage === 'payment') {
      startNewAttempt();
      setCheckoutStatus('failed');
      setLastError(outcome.errors[0] ?? 'Simulated payment did not complete.');
    }
  };

  if (items.length === 0) {
    return (
      <WebShell maxWidth={webLayout.maxWidthNarrow}>
        <View style={styles.emptyBox}>
          <Ionicons name="bag-outline" size={48} color={palette.text.tertiary} />
          <AppText variant="h2" color={palette.text.primary}>
            Your cart is empty
          </AppText>
          <AppText variant="bodySmall" color={palette.text.secondary}>
            Add dishes from a restaurant menu before proceeding to checkout.
          </AppText>
          <AppButton label="Browse Restaurants" onPress={() => router.replace('/home')} />
        </View>
      </WebShell>
    );
  }

  return (
    <WebShell maxWidth={webLayout.maxWidthStandard}>
      <View style={styles.pageHeader}>
        <AppText variant="h1" color={palette.text.primary} style={styles.title}>
          Secure Checkout
        </AppText>
        <AppText variant="bodySmall" color={palette.text.secondary}>
          Simulated campus checkout • Demo Mode
        </AppText>
      </View>

      <View style={[styles.twoCol, !isDesktop && styles.twoColStacked]}>
        <View style={styles.leftCol}>
          <View
            style={[
              styles.stepCard,
              { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
              webShadows.card,
            ]}
          >
            <DeliveryAddressCard
              location={selectedLocation}
              onChangeLocation={() => router.push('/location')}
              disabled={isBusy}
            />
            <DeliveryInstructions
              value={deliveryDraft.deliveryInstructions ?? ''}
              onChangeText={(text) => updateDeliveryDraft({ deliveryInstructions: text })}
            />
          </View>

          <View
            style={[
              styles.stepCard,
              { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
              webShadows.card,
            ]}
          >
            <DeliveryPreferenceCard
              selectedMode={deliveryMode}
              onSelectMode={setDeliveryMode}
              poolingQuote={poolingQuote}
              standardEtaLabel={
                restaurant ? `${restaurant.etaMinutesMin}–${restaurant.etaMinutesMax} mins` : undefined
              }
              pickupLocationLabel={selectedLocation?.label}
              onOpenPoolInfo={() => setPoolInfoVisible(true)}
            />

            <PoolingSavingsBanner
              visible={isPoolActiveAndEligible}
              savingsPaise={poolingQuote?.estimatedSavingsPaise ?? 0}
            />

            {poolingQuote && deliveryMode === 'campus_pool' ? (
              <View style={styles.subGroup}>
                <PoolingETAComparison quote={poolingQuote} />
                <PoolingEligibilityMessage
                  quote={poolingQuote}
                  needsReview={needsPoolingReview}
                  onConfirmReview={confirmPoolingReview}
                />
              </View>
            ) : poolingQuote && poolingQuote.eligibility !== 'ELIGIBLE' ? (
              <PoolingEligibilityMessage quote={poolingQuote} />
            ) : null}

            <DeliveryTimingCard
              deliveryTiming={deliveryTiming}
              schedulingQuote={schedulingQuote}
              requestedDeliveryIso={requestedDeliveryIso}
              onSelectImmediate={() => setDeliveryTiming('IMMEDIATE')}
              onOpenScheduleSheet={() => setScheduleSheetVisible(true)}
              onOpenInfo={() => setTimelyInfoVisible(true)}
            />

            {deliveryTiming === 'SCHEDULED' && schedulingQuote ? (
              <SchedulingEligibilityMessage
                quote={schedulingQuote}
                needsReview={needsSchedulingReview}
                onConfirmReview={confirmSchedulingReview}
                onChangeTime={() => setScheduleSheetVisible(true)}
              />
            ) : null}
          </View>

          <View
            style={[
              styles.stepCard,
              { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
              webShadows.card,
            ]}
          >
            <PaymentMethodCard
              selectedMethod={selectedPaymentMethod}
              onChangePress={() => setPaymentSheetVisible(true)}
              disabled={isBusy}
            />

            {lastError ? (
              <View style={styles.errorBanner}>
                <AppText variant="bodySmall" color={colors.status.error}>
                  {lastError}
                </AppText>
              </View>
            ) : null}

            <AppButton
              label={isBusy ? 'Placing Order...' : `Place Order • ₹${bill.totalPayable}`}
              disabled={!validation.valid || needsPoolingReview || needsSchedulingReview || isBusy}
              onPress={handlePlaceOrder}
            />
          </View>
        </View>

        <View style={styles.rightCol}>
          <View
            style={[
              styles.stickyBox,
              { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
              webShadows.stickyPanel,
            ]}
          >
            <CheckoutOrderSummary
              restaurantName={restaurant?.name ?? 'Selected Restaurant'}
              items={items}
              onEditCart={() => router.back()}
              disabled={isBusy}
            />

            <CookingInstructions value={cookingInstructions} onChangeText={setCookingInstructions} />

            {restaurant ? (
              <DeliveryEstimateCard
                etaMinutes={
                  isPoolActiveAndEligible && poolingQuote
                    ? poolingQuote.pooledEtaMax
                    : restaurant.etaMinutesMax
                }
                etaRangeLabel={
                  isPoolActiveAndEligible && poolingQuote
                    ? `${poolingQuote.pooledEtaMin}–${poolingQuote.pooledEtaMax} mins (Campus Pool)`
                    : `${restaurant.etaMinutesMin}–${restaurant.etaMinutesMax} mins`
                }
                restaurantName={restaurant.name}
                destinationName={selectedLocation?.label}
              />
            ) : null}

            <CouponCard
              appliedCoupon={appliedCoupon}
              discountAmount={bill.couponDiscount}
              onOpenCoupons={() => setCouponSheetVisible(true)}
              onRemoveCoupon={() => {
                removeCoupon();
                setCelebrationDismissed(false);
              }}
            />

            {bill.couponDiscount > 0 || isPoolActiveAndEligible ? (
              <SavingsSummaryBanner
                couponSavings={bill.couponDiscount}
                poolingSavings={
                  isPoolActiveAndEligible && poolingQuote
                    ? Math.round(poolingQuote.estimatedSavingsPaise / 100)
                    : 0
                }
              />
            ) : null}

            <BillDetails bill={bill} />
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

      <PaymentSelectionSheet
        visible={paymentSheetVisible}
        selectedMethod={selectedPaymentMethod}
        scenario={simulationScenario}
        onSelectMethod={setPaymentMethod}
        onSelectScenario={setSimulationScenario}
        onClose={() => setPaymentSheetVisible(false)}
      />

      <ScheduleDeliverySheet
        visible={scheduleSheetVisible}
        restaurant={restaurant ?? null}
        items={items}
        deliveryLocation={selectedLocation}
        deliveryMode={deliveryMode === 'campus_pool' ? 'CAMPUS_POOL' : 'STANDARD'}
        initialDateKey={selectedDateKey}
        initialSlotId={selectedSlotId}
        initialPresetId={lunchBreakPresetId}
        onConfirm={({
          dateKey,
          slotId,
          requestedDeliveryIso: nextIso,
          lunchBreakPresetId: nextPresetId,
        }) => {
          setDeliveryTiming('SCHEDULED');
          setScheduledSlot({
            dateKey,
            slotId,
            requestedDeliveryIso: nextIso,
            lunchBreakPresetId: nextPresetId,
          });
          confirmSchedulingReview();
          setScheduleSheetVisible(false);
        }}
        onClose={() => setScheduleSheetVisible(false)}
      />

      <CampusPoolInfoSheet visible={poolInfoVisible} onClose={() => setPoolInfoVisible(false)} />
      <TimelyOrderingInfoSheet
        visible={timelyInfoVisible}
        onClose={() => setTimelyInfoVisible(false)}
      />

      <SavingsCelebration
        visible={bill.couponDiscount > 0 && !celebrationDismissed}
        savingsAmount={bill.couponDiscount}
        couponCode={appliedCoupon?.code ?? ''}
        onDismiss={() => setCelebrationDismissed(true)}
      />
    </WebShell>
  );
}

const styles = StyleSheet.create({
  pageHeader: {
    gap: 4,
    marginBottom: 22,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 64,
    gap: 14,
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
    flex: 1.45,
    width: '100%',
    gap: 18,
  },
  stepCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  subGroup: {
    gap: 10,
  },
  errorBanner: {
    backgroundColor: colors.status.errorBg,
    borderRadius: radius.md,
    padding: 12,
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
});
