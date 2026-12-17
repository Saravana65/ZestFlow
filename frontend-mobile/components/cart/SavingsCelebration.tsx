import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { AnimatedNumber, BlueScribble, FadeSweep, MaskedReveal } from '@/components/motion';
import { useAppTheme, useHaptics } from '@/hooks';
import { colors, easings, motionDurations, popoverScales, radius, shadows, spacing } from '@/theme';
import { formatINR } from '@/utils';

import { CouponAppliedBadge } from './CouponAppliedBadge';

export interface SavingsCelebrationProps {
  visible: boolean;
  savingsAmount: number;
  couponCode: string;
  onDismiss: () => void;
  forceReducedMotion?: boolean;
  testID?: string;
}

const CONFETTI_DOTS = [
  { left: '8%', top: 8, color: colors.brand.primary },
  { left: '22%', top: 14, color: colors.status.success },
  { left: '76%', top: 10, color: colors.brand.primaryLight },
  { left: '88%', top: 16, color: colors.status.warning },
] as const;

export function SavingsCelebration({
  visible,
  savingsAmount,
  couponCode,
  onDismiss,
  forceReducedMotion = false,
  testID = 'savings-celebration',
}: SavingsCelebrationProps) {
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;
  const { success } = useHaptics();
  const { palette } = useAppTheme();

  const scale = useSharedValue(reduced ? popoverScales.final : popoverScales.initial);
  const opacity = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (!visible || savingsAmount <= 0) return;
    success();
    if (reduced) {
      scale.value = popoverScales.final;
      opacity.value = 1;
      return;
    }
    scale.value = popoverScales.initial;
    opacity.value = 0;
    scale.value = withTiming(popoverScales.final, {
      duration: motionDurations.popoverEnter,
      easing: easings.easeInOut,
    });
    opacity.value = withTiming(1, {
      duration: motionDurations.popoverEnter,
      easing: easings.easeInOut,
    });
  }, [opacity, reduced, savingsAmount, scale, success, visible]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  if (!visible || savingsAmount <= 0 || !couponCode) return null;

  return (
    <Animated.View
      exiting={reduced ? undefined : FadeOut.duration(motionDurations.popoverExit)}
      accessibilityLiveRegion="polite"
      style={[
        styles.card,
        {
          backgroundColor: palette.surface.successTint,
          borderColor: palette.border.accent,
        },
        cardStyle,
      ]}
      testID={testID}
    >
      {!reduced
        ? CONFETTI_DOTS.map((dot, idx) => (
            <View
              key={idx}
              pointerEvents="none"
              style={[
                styles.confettiDot,
                { left: dot.left, top: dot.top, backgroundColor: dot.color },
              ]}
            />
          ))
        : null}

      <View style={styles.topRow}>
        <View style={[styles.iconWrap, { backgroundColor: palette.surface.card }]}>
          <Ionicons name="sparkles" size={20} color={palette.brand.primary} />
        </View>
        <View style={styles.titleCol}>
          <View style={styles.badgeSparkleRow}>
            <CouponAppliedBadge code={couponCode} />
            <BlueScribble variant="sparkle" color={palette.scribble.primary} animateOnMount={!reduced} />
          </View>
          <MaskedReveal visible direction="left" forceReducedMotion={reduced}>
            <AppText variant="subtitle" color={palette.status.successDark}>
              YAY! You saved {formatINR(savingsAmount)} on this order!
            </AppText>
          </MaskedReveal>
          <BlueScribble width={96} height={8} color={palette.scribble.highlight} animateOnMount={!reduced} />
        </View>
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss savings celebration"
          hitSlop={8}
          onPress={onDismiss}
          testID={`${testID}-dismiss`}
        >
          <Ionicons name="close" size={18} color={palette.text.tertiary} />
        </AnimatedPressable>
      </View>

      <FadeSweep direction="bottom" delayMs={80}>
        <View style={styles.bottomRow}>
          <AppText variant="caption" color={palette.text.secondary}>
            Instant demo coupon discount applied
          </AppText>
        <AnimatedNumber
          value={savingsAmount}
          formatter={(v) => `-${formatINR(v)}`}
          variant="captionBold"
          color={palette.status.successDark}
          forceReducedMotion={reduced}
        />
        </View>
      </FadeSweep>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'relative',
    backgroundColor: colors.background.warmTint,
    borderRadius: radius.lg,
    padding: spacing.base,
    borderWidth: 1,
    borderColor: colors.status.success,
    gap: spacing.xs,
    ...shadows.sm,
  },
  badgeSparkleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  confettiDot: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    opacity: 0.75,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.brand.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCol: {
    flex: 1,
    gap: 4,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingLeft: 44,
  },
});
