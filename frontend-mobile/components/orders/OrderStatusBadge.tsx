import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { OrderStatus } from '@/models';
import { colors, radius, spacing } from '@/theme';

export interface OrderStatusBadgeProps {
  status: OrderStatus;
}

const STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; bg: string; fg: string }
> = {
  SCHEDULED_HOLD: {
    label: 'Scheduled (Demo)',
    bg: colors.brand.primaryTint,
    fg: colors.brand.primaryDark,
  },
  ORDER_PLACED: {
    label: 'Demo Order Placed',
    bg: colors.status.infoBg,
    fg: colors.status.info,
  },
  ORDER_CONFIRMED: {
    label: 'Confirmed',
    bg: colors.status.successBg,
    fg: colors.status.successDark,
  },
  PREPARING: {
    label: 'Preparing',
    bg: colors.brand.primaryTint,
    fg: colors.brand.primaryDark,
  },
  READY_FOR_PICKUP: {
    label: 'Ready for Pickup',
    bg: colors.status.warningBg,
    fg: colors.brand.gold,
  },
  OUT_FOR_DELIVERY: {
    label: 'Out for Delivery',
    bg: colors.brand.primaryTintStrong,
    fg: colors.brand.primaryDark,
  },
  DELIVERED: {
    label: 'Delivered (Demo)',
    bg: colors.status.successBg,
    fg: colors.status.successDark,
  },
  CANCELLED: {
    label: 'Cancelled',
    bg: colors.status.errorBg,
    fg: colors.status.error,
  },
};

export function OrderStatusBadge({ status }: OrderStatusBadgeProps) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.ORDER_PLACED;

  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg }]} testID="order-status-badge">
      <AppText variant="badge" color={cfg.fg}>
        {cfg.label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.xs,
  },
});
