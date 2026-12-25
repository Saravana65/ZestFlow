import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { colors, radius, shadows, spacing } from '@/theme';

export interface DeliveryEstimateCardProps {
  etaMinutes: number;
  etaRangeLabel?: string;
  restaurantName: string;
  destinationName?: string;
}

export function DeliveryEstimateCard({
  etaMinutes,
  etaRangeLabel,
  restaurantName,
  destinationName,
}: DeliveryEstimateCardProps) {
  return (
    <View style={styles.card} testID="delivery-estimate-card">
      <View style={styles.iconBox}>
        <Ionicons name="time-outline" size={20} color={colors.status.success} />
      </View>
      <View style={styles.content}>
        <AppText variant="subtitle">
          Estimated delivery in {etaRangeLabel ?? `${etaMinutes} mins`}
        </AppText>
        <AppText variant="caption" color={colors.text.secondary} numberOfLines={2}>
          From {restaurantName}
          {destinationName ? ` to ${destinationName}` : ''} • Demonstration ETA
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    gap: spacing.md,
    ...shadows.sm,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.status.successBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    gap: 2,
  },
});
