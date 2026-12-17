import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { useAppTheme, useHaptics } from '@/hooks';
import { Order, TrackingSheetSnapState, TrackingSnapshot } from '@/models';
import { fromPaise } from '@/services';
import { colors, radius, shadows, spacing } from '@/theme';
import { formatINR } from '@/utils';

import { CampusPickupCard } from './CampusPickupCard';
import { DeliveryPartnerCard } from './DeliveryPartnerCard';
import { OrderProgressTimeline } from './OrderProgressTimeline';

export interface TrackingBottomSheetProps {
  order: Order;
  snapshot: TrackingSnapshot;
  onOpenHelp: () => void;
  initialSnapState?: TrackingSheetSnapState;
}

export function TrackingBottomSheet({
  order,
  snapshot,
  onOpenHelp,
  initialSnapState = 'expanded',
}: TrackingBottomSheetProps) {
  const [snapState, setSnapState] = useState<TrackingSheetSnapState>(initialSnapState);
  const { selection } = useHaptics();
  const { palette, getCardDepthStyle } = useAppTheme();

  const deliveryModeLabel =
    order.deliveryMode === 'CAMPUS_POOL' ? 'Campus Pool' : 'Standard Delivery';

  const cycleSnap = () => {
    selection();
    setSnapState((prev) =>
      prev === 'collapsed' ? 'half' : prev === 'half' ? 'expanded' : 'collapsed',
    );
  };

  return (
    <View
      style={[
        styles.sheet,
        getCardDepthStyle('card'),
        {
          backgroundColor: palette.surface.card,
          borderColor: palette.border.subtle,
        },
      ]}
      testID="tracking-bottom-sheet"
    >
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel={`Tracking sheet ${snapState}. Tap to cycle`}
        onPress={cycleSnap}
        style={styles.handleRow}
        testID="tracking-sheet-toggle"
      >
        <View style={[styles.handleBar, { backgroundColor: palette.border.strong }]} />
        <View style={styles.headerLine}>
          <AppText variant="subtitle" color={palette.text.primary}>
            {snapState === 'collapsed'
              ? `${snapshot.etaMinutes} mins • ${snapshot.status.replace(/_/g, ' ')}`
              : snapState === 'half'
                ? 'Timeline & Delivery (Tap for full details)'
                : 'Hide Delivery Details'}
          </AppText>
          <Ionicons
            name={snapState === 'expanded' ? 'chevron-down' : 'chevron-up'}
            size={18}
            color={palette.text.secondary}
          />
        </View>
      </AnimatedPressable>

      {snapState !== 'collapsed' ? (
        <View style={styles.body}>
          <DeliveryPartnerCard
            riderLabel={snapshot.simulatedRiderLabel}
            deliveryModeLabel={deliveryModeLabel}
            statusLabel={snapshot.status.replace(/_/g, ' ')}
            onOpenHelp={onOpenHelp}
          />

          <CampusPickupCard
            location={order.deliveryLocation}
            deliveryInstructions={order.deliveryInstructions}
            isArrived={snapshot.isCompleted}
          />

          <OrderProgressTimeline events={snapshot.timelineEvents} />

          {snapState === 'expanded' ? (
            <View
              style={[
                styles.orderCard,
                {
                  backgroundColor: palette.surface.interactive,
                  borderColor: palette.border.subtle,
                },
              ]}
            >
              <AppText variant="subtitle" color={palette.text.primary}>
                {order.restaurantName} ({order.items.length}{' '}
                {order.items.length === 1 ? 'item' : 'items'})
              </AppText>
              {order.items.map((item) => (
                <View key={item.lineId} style={styles.itemRow}>
                  <AppText variant="bodySmall" color={palette.text.secondary} style={styles.flex}>
                    {item.quantity} × {item.name}
                  </AppText>
                  <AppText variant="bodySmall" color={palette.text.primary}>
                    {formatINR(item.lineTotal)}
                  </AppText>
                </View>
              ))}
              {order.poolingSavingsPaise && order.poolingSavingsPaise > 0 ? (
                <AppText variant="captionBold" color={palette.status.successDark}>
                  Campus Pool savings: {formatINR(fromPaise(order.poolingSavingsPaise))}
                </AppText>
              ) : null}
              <View style={styles.totalRow}>
                <AppText variant="subtitle" color={palette.text.primary}>
                  Total Paid (Demo)
                </AppText>
                <AppText variant="title" color={palette.text.primary}>
                  {formatINR(order.bill.totalPayable)}
                </AppText>
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    gap: spacing.md,
  },
  flex: {
    flex: 1,
  },
  handleRow: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    alignItems: 'center',
    gap: spacing.xs,
    ...shadows.sm,
  },
  handleBar: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border.default,
  },
  headerLine: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  body: {
    gap: spacing.md,
  },
  orderCard: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    gap: spacing.sm,
    ...shadows.sm,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
  },
});
