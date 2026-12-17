import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import { colors, radius, shadows, spacing } from '@/theme';

export interface DeliveryPartnerCardProps {
  riderLabel: string;
  deliveryModeLabel: string;
  statusLabel: string;
  onOpenHelp: () => void;
}

export function DeliveryPartnerCard({
  riderLabel,
  deliveryModeLabel,
  statusLabel,
  onOpenHelp,
}: DeliveryPartnerCardProps) {
  const { light } = useHaptics();

  return (
    <View style={styles.card} testID="delivery-partner-card">
      <View style={styles.avatar}>
        <Ionicons name="bicycle-outline" size={22} color={colors.brand.primary} />
      </View>
      <View style={styles.info}>
        <AppText variant="subtitle">{riderLabel}</AppText>
        <AppText variant="caption" color={colors.text.secondary}>
          {deliveryModeLabel} • {statusLabel} (Simulated)
        </AppText>
      </View>
      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel="Open delivery help"
        onPress={() => {
          light();
          onOpenHelp();
        }}
        style={styles.helpBtn}
        testID="tracking-help-button"
      >
        <Ionicons name="help-circle-outline" size={18} color={colors.brand.primary} />
        <AppText variant="captionBold" color={colors.brand.primary}>
          Help
        </AppText>
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    ...shadows.sm,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.brand.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    gap: 2,
  },
  helpBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.brand.primaryTint,
  },
});
