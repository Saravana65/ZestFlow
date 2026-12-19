import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/common';
import { AnimatedNumber, MagneticButton } from '@/components/motion';
import { useAppTheme, useResponsive } from '@/hooks';
import { buttonHeights, colors, durations, layout, radius, shadows, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface CartCheckoutBarProps {
  totalPayable: number;
  totalItems: number;
  disabled?: boolean;
  onProceedToCheckout: () => void;
}

export function CartCheckoutBar({
  totalPayable,
  totalItems,
  disabled = false,
  onProceedToCheckout,
}: CartCheckoutBarProps) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { palette } = useAppTheme();
  const { isWide, contentMaxWidth } = useResponsive();

  return (
    <Animated.View
      entering={reducedMotion ? undefined : FadeInDown.duration(durations.normal)}
      style={[
        styles.bar,
        {
          paddingBottom: Math.max(insets.bottom, spacing.md),
          backgroundColor: palette.surface.card,
          borderTopColor: palette.border.subtle,
        },
      ]}
    >
      <View
        style={[
          styles.inner,
          isWide ? { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' } : undefined,
        ]}
      >
        <View style={styles.priceCol}>
          <AnimatedNumber
            value={totalPayable}
            formatter={formatINR}
            variant="h3"
            color={palette.text.primary}
            testID="cart-checkout-total"
          />
          <AppText variant="caption" color={palette.text.tertiary}>
            {totalItems} {totalItems === 1 ? 'item' : 'items'} • Illustrative total
          </AppText>
        </View>

        <MagneticButton
          disabled={disabled}
          onPress={onProceedToCheckout}
          accessibilityLabel="Proceed to Checkout"
          style={[
            styles.cta,
            styles.ctaButton,
            { backgroundColor: palette.brand.primary },
            disabled && styles.ctaDisabled,
          ]}
        >
          <AppText variant="button" color={colors.text.inverse}>
            Proceed to Checkout
          </AppText>
        </MagneticButton>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: colors.background.primary,
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
    paddingHorizontal: layout.screenHorizontal,
    paddingTop: spacing.md,
    ...shadows.floating,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    width: '100%',
  },
  priceCol: {
    gap: spacing.xxs,
  },
  cta: {
    flex: 1,
  },
  ctaButton: {
    minHeight: buttonHeights.lg,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  ctaDisabled: {
    opacity: 0.48,
  },
});
