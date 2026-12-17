import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { ColourStackCard } from '@/components/motion';
import { useAppTheme } from '@/hooks';
import { Order, TrackingSnapshot } from '@/models';
import { iconSizes, spacing } from '@/theme';
import { formatISTTimeLabel } from '@/utils';

export interface TimelyOrderingMapBannerProps {
  order: Order;
  snapshot: TrackingSnapshot;
}

/**
 * Reverse KOT Timely Ordering status banner for scheduled orders.
 * Clearly shows requested delivery time, scheduled prep start, and timing risk
 * without showing rider movement before rider dispatch.
 */
export function TimelyOrderingMapBanner({
  order,
  snapshot,
}: TimelyOrderingMapBannerProps) {
  const { palette } = useAppTheme();
  if (order.deliveryTiming !== 'SCHEDULED') return null;

  const requestedLabel = order.requestedDeliveryIso
    ? formatISTTimeLabel(Date.parse(order.requestedDeliveryIso))
    : snapshot.arrivalWindowLabel;
  const prepLabel = order.scheduledDelivery?.windowLabel ?? 'Reverse KOT synced';

  return (
    <ColourStackCard tone="timely" testID="timely-ordering-map-banner">
      <View style={styles.row}>
        <Ionicons name="time" size={iconSizes.md} color={palette.status.success} />
        <View style={styles.textCol}>
          <AppText variant="subtitle" color={palette.text.primary}>
            Timely Ordering • Reverse KOT
          </AppText>
          <AppText variant="caption" color={palette.text.secondary}>
            Requested: {requestedLabel} • Prep starts: {prepLabel}
          </AppText>
          <AppText variant="caption" color={palette.text.tertiary}>
            Destination: {order.deliveryLocation.label} •{' '}
            {snapshot.status === 'SCHEDULED_HOLD'
              ? 'Rider dispatch queued after kitchen prep'
              : `Est. ${snapshot.arrivalWindowLabel} (not guaranteed)`}
          </AppText>
        </View>
      </View>
    </ColourStackCard>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
});
