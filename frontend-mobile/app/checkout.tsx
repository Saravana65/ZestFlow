import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import {
  AnimatedPressable,
  AppButton,
  AppText,
  BillDetails,
  CampusPoolInfoSheet,
  CheckoutHeader,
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
  PlaceOrderBar,
  PoolingEligibilityMessage,
  PoolingETAComparison,
  PoolingSavingsBanner,
  SavingsCelebration,
  SavingsSummaryBanner,
  ScheduleDeliverySheet,
  SchedulingEligibilityMessage,
  ScreenContainer,
  TimelyOrderingInfoSheet,
} from '@/components';
import { DemoCoupon, Restaurant } from '@/models';
import { useAppTheme, useHaptics, useResponsive } from '@/hooks';
import {
  buildConnectedCoupons,
  calculateCartBill,
  connectedCatalogueRepository,
  demoPoolingService,
  demoRepository,
  demoSchedulingService,
  formatConnectedError,
  mapCartToCustomerCart,
  mapPaymentMethodToBackend,
  mapQuoteToCartBillBreakdown,
  placeSimulatedOrder,
  validateCheckout,
} from '@/services';
import { customerOrders, Quote } from '@/services/repositories/customerOrders';
import {
  useCartStore,
  useCheckoutStore,
  useConnectionStore,
  useLocationStore,
  useOrderStore,
} from '@/stores';
import { colors, radius, spacing } from '@/theme';

export default function CheckoutScreen() {
  const { success } = useHaptics();
  const { palette } = useAppTheme();
  const { isWide, narrowMaxWidth } = useResponsive();
  const [couponSheetVisible, setCouponSheetVisible] = useState(false);
  const [paymentSheetVisible, setPaymentSheetVisible] = useState(false);
  const [poolInfoVisible, setPoolInfoVisible] = useState(false);
  const [scheduleSheetVisible, setScheduleSheetVisible] = useState(false);
  const [timelyInfoVisible, setTimelyInfoVisible] = useState(false);
  const [celebrationDismissed, setCelebrationDismissed] = useState(false);

  const operatingMode = useConnectionStore((s) => s.operatingMode);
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

  const [connectedRestaurant, setConnectedRestaurant] = useState<Restaurant | undefined>(undefined);
  const [connectedCoupons, setConnectedCoupons] = useState<DemoCoupon[] | undefined>(undefined);
  const [connectedQuote, setConnectedQuote] = useState<Quote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoteRetryTick, setQuoteRetryTick] = useState(0);

  useEffect(() => {
    if (operatingMode !== 'connected' || !activeRestaurantId) {
      setConnectedRestaurant(undefined);
      return;
    }
    const controller = new AbortController();
    connectedCatalogueRepository
      .getRestaurantDetail(activeRestaurantId, controller.signal)
      .then((detail) => {
        if (!controller.signal.aborted) {
          setConnectedRestaurant(detail.restaurant);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setConnectedRestaurant(undefined);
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
        // Ignored; quote call surfaces connectivity issues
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
      setQuoteError('Select a campus delivery location to get a server quote.');
      return;
    }

    let cancelled = false;
    setQuoteLoading(true);
    setQuoteError(null);

    const mappedCart = mapCartToCustomerCart({
      items,
      restaurantId: activeRestaurantId,
      locationId: selectedLocation.id,
      deliveryMode,
      deliveryTiming,
      requestedDeliveryIso,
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
          setQuoteError(formatConnectedError(err, 'Could not fetch server quote.'));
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
    deliveryMode,
    deliveryTiming,
    items,
    operatingMode,
    quoteRetryTick,
    requestedDeliveryIso,
    selectedLocation?.id,
  ]);

  const restaurant = useMemo(
    () =>
      operatingMode === 'connected'
        ? connectedRestaurant
        : activeRestaurantId
          ? demoRepository.getRestaurantById(activeRestaurantId)
          : undefined,
    [activeRestaurantId, connectedRestaurant, operatingMode],
  );

  // Ensure stale completed/failed checkout status resets cleanly when entering Checkout
  useEffect(() => {
    if (checkoutStatus === 'completed' || checkoutStatus === 'failed') {
      resetAttempt();
    }
    // Run only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recalculate pooling quote whenever cart items, restaurant, location, timing, or scenario change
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

  // Recalculate scheduling quote when scheduled timing is active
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

    const bookedCount = selectedSlotId
      ? getBookedSlotCount(restaurant.id, selectedSlotId)
      : 0;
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
    deliveryMode === 'campus_pool' &&
    poolingQuote?.eligibility === 'ELIGIBLE';

  const bill = useMemo(() => {
    if (operatingMode === 'connected' && connectedQuote) {
      return mapQuoteToCartBillBreakdown(connectedQuote);
    }
    return calculateCartBill(
      items,
      appliedCoupon,
      activeRestaurantId,
      isPoolActiveAndEligible && poolingQuote
        ? { deliveryChargePaiseOverride: poolingQuote.pooledDeliveryFeePaise }
        : undefined,
    );
  }, [
    activeRestaurantId,
    appliedCoupon,
    connectedQuote,
    isPoolActiveAndEligible,
    items,
    operatingMode,
    poolingQuote,
  ]);

  const validation = useMemo(() => {
    if (operatingMode === 'connected') {
      const errors: string[] = [];
      if (items.length === 0) errors.push('Your cart is empty.');
      if (!activeRestaurantId) errors.push('No active restaurant associated with the cart.');
      if (!selectedLocation?.id) errors.push('Please select a campus delivery location.');
      if (!selectedPaymentMethod) errors.push('Please select a payment method.');
      if (deliveryTiming === 'SCHEDULED' && !requestedDeliveryIso) {
        errors.push('Please select a scheduled delivery time slot.');
      }
      if (quoteError) errors.push(quoteError);
      return {
        valid: errors.length === 0 && !quoteLoading && Boolean(connectedQuote),
        errors,
      };
    }
    return validateCheckout({
      items,
      activeRestaurantId,
      appliedCoupon,
      deliveryLocation: selectedLocation,
      paymentMethod: selectedPaymentMethod,
      deliveryMode,
      deliveryTiming,
      poolingQuote,
      schedulingQuote,
    });
  }, [
    activeRestaurantId,
    appliedCoupon,
    connectedQuote,
    deliveryMode,
    deliveryTiming,
    items,
    operatingMode,
    poolingQuote,
    quoteError,
    quoteLoading,
    requestedDeliveryIso,
    schedulingQuote,
    selectedLocation,
    selectedPaymentMethod,
  ]);

  const isBusy =
    checkoutStatus === 'validating' ||
    checkoutStatus === 'processing_payment' ||
    checkoutStatus === 'creating_order';

  const handlePlaceOrder = async () => {
    if (isBusy) return;

    if (operatingMode === 'connected') {
      if (!activeRestaurantId || !selectedLocation?.id || items.length === 0) {
        setLastError('Select a campus delivery location and add items before placing an order.');
        return;
      }

      setLastError(null);
      setCheckoutStatus('validating');

      try {
        const mappedCart = mapCartToCustomerCart({
          items,
          restaurantId: activeRestaurantId,
          locationId: selectedLocation.id,
          deliveryMode,
          deliveryTiming,
          requestedDeliveryIso,
          couponCode: appliedCoupon?.code ?? null,
          deliveryNote: deliveryDraft.deliveryInstructions || cookingInstructions,
        });

        let activeQuote = connectedQuote;
        if (!activeQuote || !(activeQuote.expires_at > Date.now() / 1000 + 5)) {
          activeQuote = await customerOrders.quote(mappedCart);
          setConnectedQuote(activeQuote);
        }

        setCheckoutStatus('creating_order');
        const paymentLabel = mapPaymentMethodToBackend(selectedPaymentMethod);
        const saved = await customerOrders.load().catch(() => null);
        const attempt =
          saved?.pending &&
          saved.pending.payment === paymentLabel &&
          saved.pending.quote_id === activeQuote.quote_id
            ? saved.pending
            : customerOrders.attempt(mappedCart, activeQuote, paymentLabel);

        await customerOrders.save(mappedCart, attempt);
        const receipt = await customerOrders.submit(attempt);
        await customerOrders.save({
          restaurant_id: '',
          location_id: selectedLocation.id,
          items: [],
        });

        setCheckoutStatus('completed');
        success();
        clearCart();
        resetAttempt();
        router.replace(`/order-confirmation/${receipt.order_id}`);
      } catch (err) {
        setCheckoutStatus('failed');
        setLastError(
          formatConnectedError(err, 'Unable to place your order with the ZestFlow server.'),
        );
      }
      return;
    }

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
    if (checkoutStatus === 'completed') {
      return (
        <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
          <View />
        </ScreenContainer>
      );
    }
    return (
      <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
        <CheckoutHeader onBack={() => router.back()} />
        <View style={styles.emptyState}>
          <Ionicons name="bag-outline" size={48} color={colors.text.tertiary} />
          <AppText variant="h3" align="center">
            Your cart is empty
          </AppText>
          <AppText variant="bodySmall" color={colors.text.secondary} align="center">
            Add dishes from a restaurant menu before proceeding to checkout.
          </AppText>
          <AppButton
            label="Browse Restaurants"
            onPress={() => router.replace('/(tabs)/food')}
          />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer
      edges={['top']}
      horizontalPadding={false}
      backgroundColor={palette.background.canvas}
      style={styles.root}
    >
      <CheckoutHeader
        restaurantName={restaurant?.name}
        itemCount={items.reduce((sum, line) => sum + line.quantity, 0)}
        onBack={() => router.back()}
        disabled={isBusy}
        badgeLabel={operatingMode === 'connected' ? 'CONNECTED' : 'DEMO'}
      />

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
          {appliedCoupon && bill.couponDiscount > 0 && !celebrationDismissed ? (
            <SavingsCelebration
              visible
              savingsAmount={bill.couponDiscount}
              couponCode={appliedCoupon.code}
              onDismiss={() => setCelebrationDismissed(true)}
            />
          ) : (
            <SavingsSummaryBanner
              couponSavings={bill.couponDiscount}
              poolingSavings={
                isPoolActiveAndEligible && poolingQuote
                  ? Math.round(poolingQuote.estimatedSavingsPaise / 100)
                  : 0
              }
            />
          )}

          <DeliveryAddressCard
            location={selectedLocation}
            onChangeLocation={() => router.push('/location')}
            disabled={isBusy}
          />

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

          <DeliveryPreferenceCard
            selectedMode={deliveryMode}
            onSelectMode={setDeliveryMode}
            poolingQuote={poolingQuote}
            standardEtaLabel={
              restaurant
                ? `${restaurant.etaMinutesMin}–${restaurant.etaMinutesMax} mins`
                : undefined
            }
            pickupLocationLabel={selectedLocation?.label}
            onOpenPoolInfo={() => setPoolInfoVisible(true)}
          />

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

          <PoolingSavingsBanner
            visible={isPoolActiveAndEligible}
            savingsPaise={poolingQuote?.estimatedSavingsPaise ?? 0}
          />

          {poolingQuote && deliveryMode === 'campus_pool' ? (
            <>
              <PoolingETAComparison quote={poolingQuote} />
              <PoolingEligibilityMessage
                quote={poolingQuote}
                needsReview={needsPoolingReview}
                onConfirmReview={confirmPoolingReview}
              />
            </>
          ) : poolingQuote && poolingQuote.eligibility !== 'ELIGIBLE' ? (
            <PoolingEligibilityMessage quote={poolingQuote} />
          ) : null}

          <CheckoutOrderSummary
            restaurantName={restaurant?.name ?? 'Selected Restaurant'}
            items={items}
            onEditCart={() => router.back()}
            disabled={isBusy}
          />

          <DeliveryInstructions
            value={deliveryDraft.deliveryInstructions ?? ''}
            onChangeText={(text) =>
              updateDeliveryDraft({ deliveryInstructions: text })
            }
          />

          <CookingInstructions
            value={cookingInstructions}
            onChangeText={setCookingInstructions}
          />

          <CouponCard
            appliedCoupon={appliedCoupon}
            discountAmount={bill.couponDiscount}
            onOpenCoupons={() => setCouponSheetVisible(true)}
            onRemoveCoupon={removeCoupon}
          />

          <PaymentMethodCard
            selectedMethod={selectedPaymentMethod}
            onChangePress={() => setPaymentSheetVisible(true)}
            disabled={isBusy}
          />

          <BillDetails bill={bill} />

          {operatingMode === 'connected' && quoteLoading ? (
            <View style={styles.errorCard}>
              <ActivityIndicator size="small" color={colors.brand.primary} />
              <AppText variant="bodySmall" color={colors.text.secondary}>
                Fetching authoritative server quote…
              </AppText>
            </View>
          ) : null}

          {operatingMode === 'connected' && quoteError && !lastError ? (
            <View style={styles.errorCard} testID="checkout-quote-error-banner">
              <Ionicons name="alert-circle" size={20} color={colors.status.error} />
              <View style={styles.errorContent}>
                <AppText variant="bodySmall" color={colors.status.error}>
                  {quoteError}
                </AppText>
                <View style={styles.errorActions}>
                  <AnimatedPressable
                    onPress={() => setQuoteRetryTick((n) => n + 1)}
                    style={styles.errorActionBtn}
                  >
                    <AppText variant="captionBold" color={colors.brand.primary}>
                      Retry Quote
                    </AppText>
                  </AnimatedPressable>
                </View>
              </View>
            </View>
          ) : null}

          {lastError ? (
            <View style={styles.errorCard} testID="checkout-error-banner">
              <Ionicons name="alert-circle" size={20} color={colors.status.error} />
              <View style={styles.errorContent}>
                <AppText variant="bodySmall" color={colors.status.error}>
                  {lastError}
                </AppText>
                <View style={styles.errorActions}>
                  <AnimatedPressable
                    onPress={() => setPaymentSheetVisible(true)}
                    style={styles.errorActionBtn}
                  >
                    <AppText variant="captionBold" color={colors.brand.primary}>
                      Change Payment
                    </AppText>
                  </AnimatedPressable>
                  <AnimatedPressable
                    onPress={handlePlaceOrder}
                    style={styles.errorActionBtn}
                    testID="checkout-retry-button"
                  >
                    <AppText variant="captionBold" color={colors.status.error}>
                      Retry
                    </AppText>
                  </AnimatedPressable>
                </View>
              </View>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <PlaceOrderBar
        totalPayable={bill.totalPayable}
        paymentMethod={selectedPaymentMethod}
        checkoutStatus={checkoutStatus}
        connected={operatingMode === 'connected'}
        disabled={
          !validation.valid ||
          (operatingMode === 'demo' && (needsPoolingReview || needsSchedulingReview)) ||
          isBusy
        }
        onPlaceOrder={handlePlaceOrder}
      />

      <CouponSelectionSheet
        visible={couponSheetVisible}
        subtotal={bill.itemSubtotal + bill.customizationTotal}
        restaurantId={activeRestaurantId}
        appliedCoupon={appliedCoupon}
        coupons={connectedCoupons}
        onClose={() => setCouponSheetVisible(false)}
        onApplyCoupon={(coupon) => {
          applyCoupon(coupon);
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

      <CampusPoolInfoSheet
        visible={poolInfoVisible}
        onClose={() => setPoolInfoVisible(false)}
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
          setScheduleSheetVisible(false);
        }}
        onClose={() => setScheduleSheetVisible(false)}
      />

      <TimelyOrderingInfoSheet
        visible={timelyInfoVisible}
        onClose={() => setTimelyInfoVisible(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background.secondary,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.status.errorBg,
    borderWidth: 1,
    borderColor: colors.status.error,
  },
  errorContent: {
    flex: 1,
    gap: spacing.xs,
  },
  errorActions: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  errorActionBtn: {
    paddingVertical: 2,
  },
});
