import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/components/common/AppText';
import { MaskedReveal } from '@/components/motion';
import { Order } from '@/models';
import { colors, durations, radius, shadows, spacing, springs } from '@/theme';
import { formatINR } from '@/utils';

import { OrderStatusBadge } from './OrderStatusBadge';

export interface OrderConfirmationCardProps {
  order: Order;
}

export function OrderConfirmationCard({ order }: OrderConfirmationCardProps) {
  return (
    <View style={styles.card} testID="order-confirmation-card">
      <ConfirmationBadge />

      <View style={styles.headingBlock}>
        <OrderStatusBadge status={order.status} />
        <MaskedReveal visible>
          <AppText variant="h2" align="center">
            Demo Order Confirmed!
          </AppText>
        </MaskedReveal>
        <AppText variant="bodySmall" color={colors.text.secondary} align="center">
          Order {order.id} • Simulated local placement
        </AppText>
      </View>

      <View style={styles.divider} />

      <View style={styles.metaGrid}>
        <View style={styles.metaRow}>
          <AppText variant="caption" color={colors.text.secondary}>
            Restaurant
          </AppText>
          <AppText variant="bodyMedium">{order.restaurantName}</AppText>
        </View>
        <View style={styles.metaRow}>
          <AppText variant="caption" color={colors.text.secondary}>
            Delivering to
          </AppText>
          <AppText variant="bodyMedium" numberOfLines={1}>
            {order.deliveryLocation.label}
          </AppText>
        </View>
        <View style={styles.metaRow}>
          <AppText variant="caption" color={colors.text.secondary}>
            Estimated arrival
          </AppText>
          <AppText variant="bodyMedium" color={colors.status.successDark}>
            {order.estimatedEtaMinutes} mins (Demo ETA)
          </AppText>
        </View>
        <View style={styles.metaRow}>
          <AppText variant="caption" color={colors.text.secondary}>
            Payment
          </AppText>
          <AppText variant="bodyMedium">
            {order.paymentMethod.title} ({order.paymentStatus})
          </AppText>
        </View>
        <View style={styles.metaRow}>
          <AppText variant="caption" color={colors.text.secondary}>
            Total paid (Demo)
          </AppText>
          <AppText variant="title" tabularNums>
            {formatINR(order.bill.totalPayable)}
          </AppText>
        </View>
        {order.bill.couponDiscount + Math.round((order.poolingSavingsPaise ?? 0) / 100) > 0 ? (
          <View style={styles.metaRow}>
            <AppText variant="caption" color={colors.status.successDark}>
              Total savings (Demo)
            </AppText>
            <AppText variant="captionBold" color={colors.status.successDark} tabularNums>
              {formatINR(order.bill.couponDiscount + Math.round((order.poolingSavingsPaise ?? 0) / 100))}
            </AppText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    alignItems: 'center',
    gap: spacing.lg,
    ...shadows.md,
  },
  checkCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.status.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headingBlock: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  divider: {
    width: '100%',
    height: 1,
    backgroundColor: colors.border.subtle,
  },
  metaGrid: {
    width: '100%',
    gap: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
});

export function ConfirmationBadge(){
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(reducedMotion ? 1 : 0.72);
  const opacity = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      scale.value = 1;
      opacity.value = 1;
      return;
    }
    scale.value = withSpring(1, springs.gentle);
    opacity.value = withTiming(1, { duration: durations.normal });
  }, [opacity, reducedMotion, scale]);

  const animatedBadgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
      <Animated.View style={[styles.checkCircle, animatedBadgeStyle]}>
        <Ionicons name="checkmark" size={34} color={colors.text.inverse} />
      </Animated.View>

  );
}
