import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutUp, useReducedMotion } from 'react-native-reanimated';

import { AnimatedPressable, AppText } from '@/components/common';
import { useAppTheme } from '@/hooks/useAppTheme';
import { durations, iconSizes, radius, shadows, spacing } from '@/theme';

export const DEFAULT_SEARCH_SUGGESTIONS = [
  "Try 'Biryani'",
  "Try 'Burger'",
  'Find meals under ₹200',
  'Something light to eat',
  'Order lunch for 1 PM',
  'Find campus-friendly meals',
];

export interface AnimatedSearchBarProps {
  suggestions?: string[];
  isActive?: boolean;
  onPress: () => void;
  onVoicePress?: () => void;
}

export function AnimatedSearchBar({
  suggestions = DEFAULT_SEARCH_SUGGESTIONS,
  isActive = true,
  onPress,
  onVoicePress,
}: AnimatedSearchBarProps) {
  const reducedMotion = useReducedMotion();
  const { palette } = useAppTheme();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!isActive || reducedMotion || suggestions.length <= 1) return;

    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % suggestions.length);
    }, 2600);

    return () => clearInterval(timer);
  }, [isActive, reducedMotion, suggestions.length]);

  const currentPlaceholder = suggestions[index] ?? suggestions[0];

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: palette.surface.card,
          borderColor: palette.border.default,
        },
      ]}
    >
      <AnimatedPressable
        onPress={onPress}
        hapticFeedback
        accessibilityRole="search"
        accessibilityLabel={currentPlaceholder}
        style={styles.searchMainTap}
      >
        <Ionicons name="search" size={iconSizes.md} color={palette.text.secondary} />
        <View style={styles.placeholderSlot}>
          <Animated.View
            key={currentPlaceholder}
            entering={reducedMotion ? undefined : FadeInDown.duration(durations.normal)}
            exiting={reducedMotion ? undefined : FadeOutUp.duration(durations.fast)}
          >
            <AppText variant="body" color={palette.text.tertiary} numberOfLines={1}>
              {currentPlaceholder}
            </AppText>
          </Animated.View>
        </View>
      </AnimatedPressable>

      <View style={[styles.divider, { backgroundColor: palette.border.default }]} />

      <AnimatedPressable
        onPress={onVoicePress ?? onPress}
        hapticFeedback
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Voice search"
        style={styles.micTap}
      >
        <Ionicons name="mic-outline" size={iconSizes.md} color={palette.brand.primary} />
      </AnimatedPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    height: 48,
    gap: spacing.sm,
    ...shadows.sm,
  },
  searchMainTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: '100%',
  },
  placeholderSlot: {
    flex: 1,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  divider: {
    width: 1,
    height: 18,
  },
  micTap: {
    paddingHorizontal: spacing.xxs,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
