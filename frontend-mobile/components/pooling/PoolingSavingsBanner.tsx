import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeIn, FadeOut, useReducedMotion } from 'react-native-reanimated';

import { AppText } from '@/components/common/AppText';
import { MaskedReveal } from '@/components/motion/MaskedReveal';
import { fromPaise } from '@/services';
import { colors, durations, radius, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface PoolingSavingsBannerProps {
  visible: boolean;
  savingsPaise: number;
}

export function PoolingSavingsBanner({
  visible,
  savingsPaise,
}: PoolingSavingsBannerProps) {
  const reducedMotion = useReducedMotion();

  if (!visible || savingsPaise <= 0) {
    return null;
  }

  const savingsRupees = fromPaise(savingsPaise);

  return (
    <MaskedReveal visible={visible} forceReducedMotion={Boolean(reducedMotion)}>
      <Animated.View
        entering={reducedMotion ? undefined : FadeIn.duration(durations.fast)}
        exiting={reducedMotion ? undefined : FadeOut.duration(durations.fast)}
        style={styles.banner}
        testID="pooling-savings-banner"
      >
        <Ionicons name="leaf-outline" size={18} color={colors.status.successDark} />
        <AppText variant="captionBold" color={colors.status.successDark} style={styles.text}>
          You're saving {formatINR(savingsRupees)} with Campus Pool! (Demo)
        </AppText>
      </Animated.View>
    </MaskedReveal>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.status.successBg,
    borderWidth: 1,
    borderColor: colors.status.success,
  },
  text: {
    flex: 1,
  },
});
