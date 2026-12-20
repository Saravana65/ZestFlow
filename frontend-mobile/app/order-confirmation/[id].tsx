import { useConnectionStore } from '@/stores/useConnectionStore';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import {
  AppButton,
  AppText,
  BillDetails,
  OrderConfirmationCard,
  ScreenContainer,
} from '@/components';
import { Order } from '@/models';
import { formatConnectedError, fromPaise, mapReceiptToOrder } from '@/services';
import { customerOrders } from '@/services/repositories/customerOrders';
import { useOrderStore } from '@/stores';
import { colors, radius, spacing } from '@/theme';
import { formatINR, formatISTDateLabel, formatISTTimeLabel } from '@/utils';

export default function OrderConfirmationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const operatingMode = useConnectionStore((s) => s.operatingMode);
  const localOrder = useOrderStore((s) => (id ? s.getOrderById(id) : undefined));

  const [connectedOrder, setConnectedOrder] = useState<Order | undefined>(undefined);
  const [loading, setLoading] = useState(operatingMode === 'connected');
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (operatingMode !== 'connected' || !id) {
      setConnectedOrder(undefined);
      setLoading(false);
      setError(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    customerOrders
      .detail(id)
      .then((receipt) => {
        if (active) {
          setConnectedOrder(mapReceiptToOrder(receipt));
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setConnectedOrder(undefined);
          setError(formatConnectedError(err, 'Could not load order confirmation from the server.'));
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [id, operatingMode, retryTick]);

  const order = operatingMode === 'connected' ? connectedOrder : localOrder;

  if (operatingMode === 'connected' && loading) {
    return (
      <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
        <View style={styles.missingBox}>
          <ActivityIndicator size="large" color={colors.brand.primary} />
          <AppText variant="bodySmall" color={colors.text.secondary} align="center">
            Confirming your order with ZestFlow server…
          </AppText>
        </View>
      </ScreenContainer>
    );
  }

  if (operatingMode === 'connected' && error) {
    return (
      <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
        <View style={styles.missingBox}>
          <Ionicons name="alert-circle-outline" size={48} color={colors.status.error} />
          <AppText variant="h3" align="center">
            Could not load confirmation
          </AppText>
          <AppText variant="bodySmall" color={colors.status.error} align="center">
            {error}
          </AppText>
          <AppButton label="Retry" fullWidth onPress={() => setRetryTick((n) => n + 1)} />
          <AppButton
            label="View Orders"
            variant="secondary"
            fullWidth
            onPress={() => router.replace('/(tabs)/orders')}
          />
        </View>
      </ScreenContainer>
    );
  }

  if (!order) {
    return (
      <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
        <View style={styles.missingBox} testID="order-not-found">
          <Ionicons name="receipt-outline" size={48} color={colors.text.tertiary} />
          <AppText variant="h3" align="center">
            Order not found
          </AppText>
          <AppText variant="bodySmall" color={colors.text.secondary} align="center">
            {operatingMode === 'connected'
              ? `We could not find a connected order matching "${id ?? 'unknown'}".`
              : `We could not find a local demo order matching "${id ?? 'unknown'}".`}
          </AppText>
          <AppButton
            label="View Orders"
            fullWidth
            onPress={() => router.replace('/(tabs)/orders')}
          />
          <AppButton
            label="Back to Home"
            variant="secondary"
            fullWidth
            onPress={() => router.replace('/(tabs)/home')}
          />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <OrderConfirmationCard order={order} />

        {order.deliveryTiming === 'SCHEDULED' && order.requestedDeliveryIso ? (
          <View style={styles.scheduledCard} testID="order-confirmation-scheduled-summary">
            <AppText variant="subtitle" color={colors.brand.primaryDark}>
              Scheduled order confirmed — Demo
            </AppText>
            <AppText variant="bodySmall" color={colors.text.secondary}>
              Requested delivery:{' '}
              {order.schedulingQuoteSnapshot
                ? `${formatISTDateLabel(order.schedulingQuoteSnapshot.dateKey, Date.now())}, `
                : ''}
              {formatISTTimeLabel(Date.parse(order.requestedDeliveryIso))}
            </AppText>
            {order.estimatedArrivalWindow ? (
              <AppText variant="bodySmall" color={colors.text.secondary}>
                Estimated arrival window: {order.estimatedArrivalWindow.label} (Simulated)
              </AppText>
            ) : null}
          </View>
        ) : null}

        {order.deliveryMode === 'CAMPUS_POOL' ? (
          <View style={styles.poolCard} testID="order-confirmation-pool-summary">
            <AppText variant="subtitle" color={colors.status.successDark}>
              Campus Pool order confirmed — Demo
            </AppText>
            <AppText variant="bodySmall" color={colors.text.secondary}>
              Pickup point: {order.deliveryLocation.label} • Est. {order.estimatedEtaMinutes} mins (Simulated)
            </AppText>
            <AppText variant="bodySmall" color={colors.text.secondary}>
              Standard fee: {formatINR(fromPaise(order.standardDeliveryFeePaise ?? 3500))} → Pooled fee: {formatINR(fromPaise(order.finalDeliveryFeePaise ?? order.bill.deliveryChargePaise))}
              {order.poolingSavingsPaise && order.poolingSavingsPaise > 0
                ? ` (Saved ${formatINR(fromPaise(order.poolingSavingsPaise))})`
                : ''}
            </AppText>
          </View>
        ) : null}

        <View style={styles.card}>
          <AppText variant="subtitle">Items Ordered ({order.items.length})</AppText>
          {order.items.map((item) => (
            <View key={item.lineId} style={styles.itemRow}>
              <View style={styles.itemLeft}>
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

        {order.deliveryInstructions || order.cookingInstructions ? (
          <View style={styles.card}>
            <AppText variant="subtitle">Preferences</AppText>
            {order.deliveryInstructions ? (
              <AppText variant="bodySmall" color={colors.text.secondary}>
                Delivery: {order.deliveryInstructions}
              </AppText>
            ) : null}
            {order.cookingInstructions ? (
              <AppText variant="bodySmall" color={colors.text.secondary}>
                Cooking: {order.cookingInstructions}
              </AppText>
            ) : null}
          </View>
        ) : null}

        <BillDetails bill={order.bill} />

        <View style={styles.actions}>
          {order.status === 'DELIVERED' && !order.reviewSubmitted ? (
            <AppButton
              label="Rate Your Order"
              fullWidth
              onPress={() => router.push(`/review/${order.id}`)}
            />
          ) : null}
          <AppButton
            label="Track Demo Order"
            fullWidth
            onPress={() => router.replace(`/tracking/${order.id}`)}
          />
          <AppButton
            label="Back to Home"
            variant="secondary"
            fullWidth
            onPress={() => router.replace('/(tabs)/home')}
          />
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background.secondary,
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  missingBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    gap: spacing.sm,
  },
  poolCard: {
    backgroundColor: colors.status.successBg,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.status.success,
    gap: spacing.xs,
  },
  scheduledCard: {
    backgroundColor: colors.brand.primaryTint,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.brand.primary,
    gap: spacing.xs,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  itemLeft: {
    flex: 1,
    gap: 2,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
