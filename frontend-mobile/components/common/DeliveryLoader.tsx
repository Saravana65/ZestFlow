import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { useAppTheme } from '@/hooks/useAppTheme';
import { spacing } from '@/theme';

import { AnimatedClockRing } from './AnimatedClockRing';
import { ZestFlowMascot } from './ZestFlowMascot';

export type DeliveryLoaderMessage =
  | 'Finding something delicious'
  | 'Getting your meal ready'
  | 'Great food takes good timing'
  | 'Bringing your favourites closer';

export interface DeliveryLoaderProps {
  message?: DeliveryLoaderMessage | string;
  forceReducedMotion?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Branded ZestFlow delivery loader combining AnimatedClockRing and ZestFlowMascot.
 * Use only for genuine asynchronous work; never displays fabricated progress percentages.
 */
export function DeliveryLoader({
  message = 'Great food takes good timing',
  forceReducedMotion = false,
  style,
}: DeliveryLoaderProps) {
  const { palette } = useAppTheme();

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: palette.background.primary },
        style,
      ]}
      accessibilityRole="progressbar"
      accessibilityLabel={message}
      testID="delivery-loader"
    >
      <View style={styles.ringWrap}>
        <AnimatedClockRing size={84} forceReducedMotion={forceReducedMotion} />
        <View style={styles.mascotCenter}>
          <ZestFlowMascot forceReducedMotion={forceReducedMotion} />
        </View>
      </View>
      <AppText variant="subtitle" color={palette.text.primary} align="center">
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  ringWrap: {
    width: 84,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  mascotCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
