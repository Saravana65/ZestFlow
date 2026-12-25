import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { BlueScribble, ColourStackCard } from '@/components/motion';
import { useAppTheme } from '@/hooks';
import { Order, TrackingSnapshot } from '@/models';
import { fromPaise } from '@/services';
import { colors, iconSizes, radius, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface CampusPoolingMapCardProps {
  order: Order;
  snapshot: TrackingSnapshot;
}

/**
 * Campus Food Pooling journey card integrated with tracking.
 * Protects unrelated pooled customer identities and displays savings + freshness.
 */
export function CampusPoolingMapCard({
  order,
  snapshot,
}: CampusPoolingMapCardProps) {
  const { palette } = useAppTheme();
  if (order.deliveryMode !== 'CAMPUS_POOL') return null;

  const savingsRupees = order.poolingSavingsPaise
    ? fromPaise(order.poolingSavingsPaise)
    : 20;

  return (
    <ColourStackCard tone="campus" testID="campus-pooling-map-card">
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="people" size={iconSizes.md} color={palette.scribble.primary} />
          <AppText variant="subtitle" color={palette.text.primary}>
            Campus Food Pooling Route
          </AppText>
        </View>
        <View style={[styles.savingsPill, { backgroundColor: palette.surface.successTint }]}>
          <AppText variant="badge" color={palette.status.successDark}>
            Saved {formatINR(savingsRupees)}
          </AppText>
        </View>
      </View>

      <BlueScribble width={88} height={8} color={palette.scribble.highlight} />

      <View style={styles.stopsList}>
        <View style={styles.stopRow}>
          <View style={[styles.dot, { backgroundColor: colors.brand.primary }]} />
          <AppText variant="caption" color={palette.text.secondary} numberOfLines={1}>
            1. Pickup: {order.restaurantName}
          </AppText>
        </View>
        <View style={styles.stopRow}>
          <View style={[styles.dot, { backgroundColor: palette.scribble.primary }]} />
          <AppText variant="caption" color={palette.text.secondary} numberOfLines={1}>
            2. Pooled Campus Stop (Identity & address protected)
          </AppText>
        </View>
        <View style={styles.stopRow}>
          <View style={[styles.dot, { backgroundColor: colors.status.success }]} />
          <AppText variant="captionBold" color={palette.text.primary} numberOfLines={1}>
            3. Your Drop: {order.deliveryLocation.label}
          </AppText>
        </View>
      </View>

      <View style={[styles.footerRow, { borderTopColor: palette.border.subtle }]}>
        <AppText variant="caption" color={palette.text.tertiary}>
          Freshness guard:{' '}
          {snapshot.freshnessAtRisk ? 'Monitoring exposure' : 'Within freshness window'}
        </AppText>
        <AppText variant="captionBold" color={palette.text.primary}>
          {snapshot.arrivalWindowLabel}
        </AppText>
      </View>
    </ColourStackCard>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginBottom: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  savingsPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  stopsList: {
    gap: 6,
    marginTop: spacing.xs,
  },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  footerRow: {
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
});
