import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { AnimatedNumber, StagedFocusContainer } from '@/components/motion';
import { OrderStatusBadge } from '@/components/orders/OrderStatusBadge';
import { OrderStatus, ScheduledDeliveryRisk } from '@/models';
import { colors, radius, shadows, spacing } from '@/theme';

export interface LiveETACardProps {
  status: OrderStatus;
  etaMinutes: number;
  arrivalWindowLabel: string;
  requestedTimeLabel?: string;
  scheduledRisk?: ScheduledDeliveryRisk;
}

const RISK_LABELS: Record<
  ScheduledDeliveryRisk,
  { label: string; bg: string; fg: string }
> = {
  on_track: {
    label: 'On Track',
    bg: colors.status.successBg,
    fg: colors.status.successDark,
  },
  possible_delay: {
    label: 'Possible Delay',
    bg: colors.brand.goldTint,
    fg: colors.brand.gold,
  },
  expected_late: {
    label: 'Expected Late Arrival',
    bg: colors.status.errorBg,
    fg: colors.status.error,
  },
  delivered: {
    label: 'Delivered',
    bg: colors.status.successBg,
    fg: colors.status.successDark,
  },
};

export function LiveETACard({
  status,
  etaMinutes,
  arrivalWindowLabel,
  requestedTimeLabel,
  scheduledRisk,
}: LiveETACardProps) {
  const isTerminal = status === 'DELIVERED' || status === 'CANCELLED';
  const riskCfg = scheduledRisk ? RISK_LABELS[scheduledRisk] : null;

  return (
    <StagedFocusContainer focused={!isTerminal}>
      <View style={styles.card} testID="live-eta-card">
        <View style={styles.topRow}>
          <OrderStatusBadge status={status} />
          {riskCfg ? (
            <View style={[styles.riskBadge, { backgroundColor: riskCfg.bg }]}>
              <AppText variant="badge" color={riskCfg.fg}>
                {riskCfg.label}
              </AppText>
            </View>
          ) : null}
        </View>

        {status === 'DELIVERED' || status === 'CANCELLED' ? (
          <AppText variant="h2" tabularNums>
            {status === 'DELIVERED' ? 'Delivered (Demo)' : 'Order Cancelled'}
          </AppText>
        ) : (
          <AnimatedNumber
            value={etaMinutes}
            formatter={(m) => `Arriving in ${m} ${m === 1 ? 'minute' : 'minutes'}`}
            variant="h2"
            testID="live-eta-value"
          />
        )}

        <AppText variant="bodySmall" color={colors.text.secondary}>
          {isTerminal
            ? arrivalWindowLabel
            : `Estimated arrival: ${arrivalWindowLabel} (Simulated)`}
        </AppText>

        {requestedTimeLabel ? (
          <AppText variant="caption" color={colors.text.tertiary}>
            Requested scheduled delivery: {requestedTimeLabel}
          </AppText>
        ) : null}
      </View>
    </StagedFocusContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    gap: spacing.xs,
    ...shadows.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  riskBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.xs,
  },
});
