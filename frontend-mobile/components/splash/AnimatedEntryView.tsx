import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { useEntrySplashAnimation } from '@/animations';
import { AppText } from '@/components/common';
import { colors, iconSizes, radius, spacing } from '@/theme';

export interface AnimatedEntryViewProps {
  readyToNavigate: boolean;
  onAnimationComplete: () => void;
}

export function AnimatedEntryView({
  readyToNavigate,
  onAnimationComplete,
}: AnimatedEntryViewProps) {
  const { logoStyle, taglineStyle } = useEntrySplashAnimation({
    readyToNavigate,
    onAnimationComplete,
  });

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.logoGroup, logoStyle]}>
        <View style={styles.logoMark}>
          <Ionicons name="flash" size={iconSizes.xxl} color={colors.brand.primary} />
        </View>
        <AppText variant="display" color={colors.text.inverse} align="center">
          ZestFlow
        </AppText>
      </Animated.View>

      <Animated.View style={[styles.taglineWrap, taglineStyle]}>
        <AppText variant="subtitle" color={colors.brand.primaryTint} align="center">
          Campus Food Delivery • Prototype
        </AppText>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.primary,
    paddingHorizontal: spacing.xl,
  },
  logoGroup: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  logoMark: {
    width: 84,
    height: 84,
    borderRadius: radius.xl,
    backgroundColor: colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taglineWrap: {
    marginTop: spacing.xs,
  },
});
