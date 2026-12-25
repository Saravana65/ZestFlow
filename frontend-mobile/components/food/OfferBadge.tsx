import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { AppText } from '@/components/common';
import { colors, iconSizes, radius, spacing } from '@/theme';

export interface OfferBadgeProps {
  label: string;
  variant?: 'overlay' | 'inline';
  style?: StyleProp<ViewStyle>;
}

export function OfferBadge({
  label,
  variant = 'inline',
  style,
}: OfferBadgeProps) {
  const isOverlay = variant === 'overlay';

  return (
    <View
      style={[
        styles.container,
        isOverlay ? styles.overlay : styles.inline,
        style,
      ]}
    >
      <MaterialCommunityIcons
        name="brightness-percent"
        size={iconSizes.sm}
        color={isOverlay ? colors.text.inverse : colors.brand.accentBlue}
      />
      <AppText
        variant="badge"
        color={isOverlay ? colors.text.inverse : colors.brand.accentBlue}
        numberOfLines={1}
        style={styles.text}
      >
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.xs,
  },
  inline: {
    backgroundColor: colors.brand.accentBlueTint,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    alignSelf: 'flex-start',
  },
  overlay: {
    backgroundColor: 'transparent',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
  },
  text: {
    flexShrink: 1,
  },
});
