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
import { colors, radius, shadows, spacing, springs } from '@/theme';

export interface ReviewConfirmationCardProps {
  restaurantName: string;
  submittedCount: number;
  updatedLivePulseScore: number | null;
  onViewRestaurant: () => void;
  onContinueBrowsing: () => void;
}

export function ReviewConfirmationCard({
  restaurantName,
  submittedCount,
  updatedLivePulseScore,
  onViewRestaurant,
  onContinueBrowsing,
}: ReviewConfirmationCardProps) {
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(reducedMotion ? 1 : 0.78);

  useEffect(() => {
    if (reducedMotion) {
      scale.value = 1;
      return;
    }
    scale.value = withSpring(1, springs.gentle);
  }, [reducedMotion, scale]);

  const badgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <View style={styles.card} testID="review-confirmation-card">
      <Animated.View style={[styles.badge, badgeStyle]}>
        <Ionicons name="checkmark" size={30} color={colors.text.inverse} />
      </Animated.View>

      <AppText variant="h2" align="center">
        Thank you for your feedback!
      </AppText>
      <AppText variant="bodySmall" color={colors.text.secondary} align="center">
        Saved {submittedCount} verified simulation {submittedCount === 1 ? 'review' : 'reviews'} for {restaurantName}.
      </AppText>

      {updatedLivePulseScore !== null ? (
        <View style={styles.pulsePill}>
          <AppText variant="captionBold" color={colors.status.successDark}>
            Updated 48h Live-Pulse: {updatedLivePulseScore.toFixed(1)} / 5
          </AppText>
        </View>
      ) : null}

      <View style={styles.actions}>
        <AppButton
          label="View Restaurant"
          fullWidth
          onPress={onViewRestaurant}
        />
        <AppButton
          label="Continue Browsing"
          variant="secondary"
          fullWidth
          onPress={onContinueBrowsing}
        />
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
    gap: spacing.md,
    ...shadows.md,
  },
  badge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.status.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulsePill: {
    backgroundColor: colors.status.successBg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
  },
  actions: {
    width: '100%',
    gap: spacing.sm,
  },
});
