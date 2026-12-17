import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import { Order } from '@/models';
import { demoTrackingService, fromPaise } from '@/services';
import { colors, radius, shadows, spacing } from '@/theme';
import { formatINR, formatISTDateLabel, formatISTTimeLabel } from '@/utils';

import { OrderStatusBadge } from './OrderStatusBadge';

export interface OrderHistoryCardProps {
  order: Order;
  onViewOrder: (orderId: string) => void;
  onTrackOrder: (orderId: string) => void;
}

export function OrderHistoryCard({
  order,
  onViewOrder,
  onTrackOrder,
}: OrderHistoryCardProps) {
  const { light } = useHaptics();

  const itemSummary = order.items
    .map((item) => `${item.quantity} × ${item.name}`)
    .join(', ');

  const placedDate = new Date(order.placedAtIso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  const isTerminal =
    order.status === 'DELIVERED' || order.status === 'CANCELLED';
  const liveSnapshot = !isTerminal
    ? demoTrackingService.getTrackingSnapshot(order)
    : null;
  const isCampusPool = order.deliveryMode === 'CAMPUS_POOL';
  const isScheduled = order.deliveryTiming === 'SCHEDULED' && Boolean(order.requestedDeliveryIso);
  const poolSavingsRupees = order.poolingSavingsPaise
    ? fromPaise(order.poolingSavingsPaise)
    : 0;
  const scheduledTimeLabel =
    isScheduled && order.requestedDeliveryIso && order.schedulingQuoteSnapshot
      ? `${formatISTDateLabel(order.schedulingQuoteSnapshot.dateKey, Date.now())}, ${formatISTTimeLabel(Date.parse(order.requestedDeliveryIso))}`
      : isScheduled && order.requestedDeliveryIso
        ? formatISTTimeLabel(Date.parse(order.requestedDeliveryIso))
        : null;

  return (
    <View style={styles.card} testID={`order-history-card-${order.id}`}>
      <View style={styles.topRow}>
        <View style={styles.restaurantBlock}>
          <View style={styles.titleLine}>
            <AppText variant="subtitle" numberOfLines={1} style={styles.restaurantName}>
              {order.restaurantName}
            </AppText>
            {isCampusPool ? (
              <View style={styles.poolBadge} testID={`order-pool-badge-${order.id}`}>
                <AppText variant="badge" color={colors.status.successDark}>
                  Campus Pool
                </AppText>
              </View>
            ) : null}
            {isScheduled ? (
              <View style={styles.scheduledBadge} testID={`order-scheduled-badge-${order.id}`}>
                <AppText variant="badge" color={colors.brand.primaryDark}>
                  Scheduled Delivery
                </AppText>
              </View>
            ) : null}
          </View>
          <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
            {order.deliveryLocation.label} • {scheduledTimeLabel ? `For ${scheduledTimeLabel}` : placedDate}
            {liveSnapshot ? ` • ETA ${liveSnapshot.etaMinutes}m` : ''}
          </AppText>
        </View>
        <OrderStatusBadge status={order.status} />
      </View>

      <AppText variant="bodySmall" color={colors.text.secondary} numberOfLines={2}>
        {itemSummary}
      </AppText>

      {isCampusPool && poolSavingsRupees > 0 ? (
        <AppText variant="captionBold" color={colors.status.successDark}>
          Saved {formatINR(poolSavingsRupees)} with Campus Pool (Demo)
        </AppText>
      ) : null}

      <View style={styles.bottomRow}>
        <View>
          <AppText variant="caption" color={colors.text.tertiary}>
            {order.id} • {order.paymentMethod.title}
          </AppText>
          <AppText variant="title">{formatINR(order.bill.totalPayable)}</AppText>
        </View>

        <View style={styles.actionsRow}>
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel={`View order ${order.id}`}
            onPress={() => {
              light();
              onViewOrder(order.id);
            }}
            style={styles.secondaryBtn}
            testID={`view-order-${order.id}`}
          >
            <AppText variant="captionBold" color={colors.text.primary}>
              View Order
            </AppText>
          </AnimatedPressable>

          {!isTerminal ? (
            <AnimatedPressable
              accessibilityRole="button"
              accessibilityLabel={`Track order ${order.id}`}
              onPress={() => {
                light();
                onTrackOrder(order.id);
              }}
              style={styles.primaryBtn}
              testID={`track-order-${order.id}`}
            >
              <Ionicons name="navigate-outline" size={14} color={colors.text.inverse} />
              <AppText variant="captionBold" color={colors.text.inverse}>
                Track
              </AppText>
            </AnimatedPressable>
          ) : order.status === 'DELIVERED' ? (
            order.reviewSubmitted ? (
              <View style={styles.reviewedPill} testID={`reviewed-badge-${order.id}`}>
                <AppText variant="captionBold" color={colors.status.successDark}>
                  Reviewed
                </AppText>
              </View>
            ) : (
              <AnimatedPressable
                accessibilityRole="button"
                accessibilityLabel={`Rate order ${order.id}`}
                onPress={() => {
                  light();
                  router.push(`/review/${order.id}`);
                }}
                style={styles.primaryBtn}
                testID={`rate-order-${order.id}`}
              >
                <Ionicons name="star-outline" size={14} color={colors.text.inverse} />
                <AppText variant="captionBold" color={colors.text.inverse}>
                  Rate Order
                </AppText>
              </AnimatedPressable>
            )
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    gap: spacing.md,
    ...shadows.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  restaurantBlock: {
    flex: 1,
    gap: 2,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  restaurantName: {
    flexShrink: 1,
  },
  poolBadge: {
    backgroundColor: colors.status.successBg,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  scheduledBadge: {
    backgroundColor: colors.brand.primaryTint,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
    paddingTop: spacing.md,
    gap: spacing.sm,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  secondaryBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface.muted,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.brand.primary,
  },
  reviewedPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.status.successBg,
  },
});
