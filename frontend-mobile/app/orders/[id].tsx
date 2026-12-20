import { ConnectedFlow } from '@/components/connected/ConnectedFlow';
import { useConnectionStore as useCheckoutMode } from '@/stores/useConnectionStore';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import {
  AppButton,
  AppText,
  BillDetails,
  BottomSheet,
  HoldToConfirmButton,
  IconButton,
  OrderStatusBadge,
  ReorderConfirmationSheet,
  ScreenContainer,
} from '@/components';
import { useHaptics } from '@/hooks';
import { prepareReorder } from '@/services';
import { useCartStore, useOrderStore } from '@/stores';
import { colors, iconSizes, radius, spacing, typographyVariants } from '@/theme';
import { formatINR, formatISTTimeLabel } from '@/utils';

export default function OrderDetailsScreen() {
  const connected = useCheckoutMode(s=>s.operatingMode==='connected');
  
  const { id } = useLocalSearchParams<{ id: string }>();
  if (connected) return <ConnectedFlow key={id} initialPage="detail" orderId={id} />;
  return <LegacyScreen />;
}

function LegacyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { success } = useHaptics();

  const order = useOrderStore((s) => (id ? s.getOrderById(id) : undefined));
  const cancelOrder = useOrderStore((s) => s.cancelOrder);
  const isOrderEligibleForReview = useOrderStore((s) => s.isOrderEligibleForReview);

  const activeCartRestaurantId = useCartStore((s) => s.activeRestaurantId);
  const clearCart = useCartStore((s) => s.clearCart);
  const tryAddItem = useCartStore((s) => s.tryAddItem);

  const [reorderVisible, setReorderVisible] = useState(false);
  const [cancelVisible, setCancelVisible] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const reorderPreview = useMemo(
    () => (order ? prepareReorder(order, activeCartRestaurantId) : null),
    [activeCartRestaurantId, order],
  );

  if (!order) {
    return (
      <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
        <View style={styles.missingBox} testID="order-details-not-found">
          <AppText variant="h3">Order not found</AppText>
          <AppButton label="Back to Orders" onPress={() => router.replace('/(tabs)/orders')} />
        </View>
      </ScreenContainer>
    );
  }

  const isTerminal = order.status === 'DELIVERED' || order.status === 'CANCELLED';
  const isCancellable =
    order.status === 'SCHEDULED_HOLD' ||
    order.status === 'ORDER_PLACED' ||
    order.status === 'ORDER_CONFIRMED';

  const handleConfirmReorder = () => {
    if (!reorderPreview || !reorderPreview.canReorder) return;
    if (reorderPreview.hasCartConflict) {
      clearCart();
    }
    for (const line of reorderPreview.eligibleLines) {
      tryAddItem(
        line.foodItem,
        line.selections,
        line.snapshot.quantity,
        line.snapshot.specialInstructions,
      );
    }
    success();
    setReorderVisible(false);
    router.push('/cart');
  };

  const handleConfirmCancel = () => {
    const res = cancelOrder(order.id, cancelReason);
    if (res.ok) {
      success();
      setCancelVisible(false);
    }
  };

  return (
    <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
      <View style={styles.topBar}>
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Go back"
          onPress={() => router.back()}
        />
        <View style={styles.flex}>
          <AppText variant="title" numberOfLines={1}>
            Order {order.id}
          </AppText>
          <AppText variant="caption" color={colors.text.secondary}>
            {order.restaurantName}
          </AppText>
        </View>
        <OrderStatusBadge status={order.status} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <AppText variant="subtitle">Delivery & Timing Snapshot</AppText>
          <AppText variant="bodySmall" color={colors.text.secondary}>
            Location: {order.deliveryLocation.label} ({order.deliveryLocation.buildingOrGate})
          </AppText>
          <AppText variant="bodySmall" color={colors.text.secondary}>
            Mode: {order.deliveryMode === 'CAMPUS_POOL' ? 'Campus Pool' : 'Standard Delivery'} •{' '}
            {order.deliveryTiming === 'SCHEDULED' ? 'Scheduled (Timely Ordering)' : 'Immediate'}
          </AppText>
          {order.requestedDeliveryIso ? (
            <AppText variant="bodySmall" color={colors.brand.primaryDark}>
              Requested delivery: {formatISTTimeLabel(Date.parse(order.requestedDeliveryIso))}
            </AppText>
          ) : null}
          {order.deliveredAtIso ? (
            <AppText variant="bodySmall" color={colors.status.successDark}>
              Delivered (Demo) at {formatISTTimeLabel(Date.parse(order.deliveredAtIso))}
            </AppText>
          ) : null}
          {order.cancelledAtIso ? (
            <AppText variant="bodySmall" color={colors.status.error}>
              Cancelled at {formatISTTimeLabel(Date.parse(order.cancelledAtIso))}
              {order.cancellationReason ? ` — ${order.cancellationReason}` : ''}
            </AppText>
          ) : null}
        </View>

        <View style={styles.card}>
          <AppText variant="subtitle">Items ({order.items.length})</AppText>
          {order.items.map((item) => (
            <View key={item.lineId} style={styles.itemRow}>
              <View style={styles.flex}>
                <AppText variant="bodyMedium">
                  {item.quantity} × {item.name}
                </AppText>
                {item.selections.length > 0 ? (
                  <AppText variant="caption" color={colors.text.tertiary}>
                    {item.selections.flatMap((s) => s.optionNames).join(', ')}
                  </AppText>
                ) : null}
              </View>
              <AppText variant="bodyMedium">{formatINR(item.lineTotal)}</AppText>
            </View>
          ))}
        </View>

        <BillDetails bill={order.bill} />

        <View style={styles.actions}>
          {!isTerminal ? (
            <AppButton
              label="Track Demo Order"
              fullWidth
              onPress={() => router.push(`/tracking/${order.id}`)}
            />
          ) : null}

          {order.status === 'DELIVERED' ? (
            <>
              <AppButton
                label="Reorder Items"
                fullWidth
                onPress={() => setReorderVisible(true)}
              />
              {isOrderEligibleForReview(order.id) ? (
                <AppButton
                  label="Rate Your Order"
                  variant="secondary"
                  fullWidth
                  onPress={() => router.push(`/review/${order.id}`)}
                />
              ) : null}
            </>
          ) : null}

          {isCancellable ? (
            <AppButton
              label="Cancel Demo Order"
              variant="outline"
              fullWidth
              onPress={() => setCancelVisible(true)}
            />
          ) : null}
        </View>
      </ScrollView>

      <ReorderConfirmationSheet
        visible={reorderVisible}
        preview={reorderPreview}
        onConfirm={handleConfirmReorder}
        onClose={() => setReorderVisible(false)}
      />

      <BottomSheet
        visible={cancelVisible}
        onClose={() => setCancelVisible(false)}
        title="Cancel Demo Order?"
      >
        <View style={styles.cancelSheet}>
          <AppText variant="bodySmall" color={colors.text.secondary}>
            Cancelling stops simulated tracking and releases any local scheduled slot capacity. No real payment or refund transaction occurs.
          </AppText>
          <TextInput
            value={cancelReason}
            onChangeText={setCancelReason}
            placeholder="Optional cancellation reason"
            placeholderTextColor={colors.text.muted}
            style={styles.cancelInput}
          />
          <HoldToConfirmButton
            label="Hold to Confirm Cancellation"
            onConfirm={handleConfirmCancel}
            testID="hold-cancel-order-button"
          />
          <AppButton
            label="Keep Order"
            variant="secondary"
            fullWidth
            onPress={() => setCancelVisible(false)}
          />
        </View>
      </BottomSheet>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  missingBox: {
    margin: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.surface.card,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    gap: spacing.xs,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  actions: {
    gap: spacing.sm,
  },
  cancelSheet: {
    gap: spacing.md,
  },
  cancelInput: {
    ...typographyVariants.bodySmall,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.default,
    color: colors.text.primary,
  },
});
