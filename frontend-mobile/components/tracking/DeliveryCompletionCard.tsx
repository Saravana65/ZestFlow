import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { AppButton } from '@/components/common/AppButton';
import { AppText } from '@/components/common/AppText';
import { MaskedReveal } from '@/components/motion';
import { colors, radius, shadows, spacing, springs } from '@/theme';
import { formatISTTimeLabel } from '@/utils';

export interface DeliveryCompletionCardProps {
  deliveredAtIso?: string;
  destinationLabel: string;
  reviewEligible: boolean;
  onViewOrderDetails: () => void;
  onRateOrder: () => void;
}

export function DeliveryCompletionCard({
  deliveredAtIso,
  destinationLabel,
  reviewEligible,
  onViewOrderDetails,
  onRateOrder,
}: DeliveryCompletionCardProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(reducedMotion ? 1 : 0.8);

  useEffect(() => {
    if (reducedMotion) {
      scale.value = 1;
      return;
    }
    scale.value = withSpring(1, springs.gentle);
  }, [reducedMotion, scale]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <View style={styles.card} testID="delivery-completion-card">
      <Animated.View style={[styles.badge, iconStyle]}>
        <Ionicons name="checkmark" size={28} color={colors.text.inverse} />
      </Animated.View>

      <MaskedReveal visible>
        <AppText variant="h3" align="center">
          Simulated Delivery Completed!
        </AppText>
      </MaskedReveal>
      <AppText variant="bodySmall" color={colors.text.secondary} align="center">
        Handed over at {destinationLabel}
        {deliveredAtIso ? ` at ${formatISTTimeLabel(Date.parse(deliveredAtIso))}` : ''}.
      </AppText>

      <View style={styles.actions}>
        <AppButton
          label="View Order Details"
          variant="secondary"
          fullWidth
          onPress={onViewOrderDetails}
        />
        {reviewEligible ? (
          <AppButton
            label="Rate Your Order (Phase 13 Preview)"
            fullWidth
            onPress={onRateOrder}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.status.successBg,
    borderRadius: radius.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.status.success,
    alignItems: 'center',
    gap: spacing.sm,
    ...shadows.md,
  },
  badge: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.status.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: {
    width: '100%',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
