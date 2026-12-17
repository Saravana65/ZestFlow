import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { useAppTheme, useHaptics } from '@/hooks';
import { colors, spacing } from '@/theme';

export interface AccountOptionRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  badgeText?: string;
  onPress: () => void;
  showDivider?: boolean;
  testID?: string;
}

export function AccountOptionRow({
  icon,
  title,
  subtitle,
  badgeText,
  onPress,
  showDivider = true,
  testID,
}: AccountOptionRowProps) {
  const { light } = useHaptics();
  const { palette } = useAppTheme();

  return (
    <AnimatedPressable
      accessibilityRole="button"
      onPress={() => {
        light();
        onPress();
      }}
      style={[
        styles.row,
        showDivider && [styles.divider, { borderBottomColor: palette.border.subtle }],
      ]}
      testID={testID}
    >
      <View style={[styles.iconWrap, { backgroundColor: palette.surface.interactive }]}>
        <Ionicons name={icon} size={20} color={palette.text.primary} />
      </View>
      <View style={styles.textCol}>
        <AppText variant="bodyMedium" color={palette.text.primary}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" color={palette.text.secondary} numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {badgeText ? (
        <View style={[styles.badge, { backgroundColor: palette.surface.warmTint }]}>
          <AppText variant="badge" color={palette.brand.primary}>
            {badgeText}
          </AppText>
        </View>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color={palette.text.tertiary} />
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 56,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  iconWrap: {
    width: 28,
    alignItems: 'center',
  },
  textCol: {
    flex: 1,
    gap: 1,
  },
  badge: {
    backgroundColor: colors.brand.primaryTint,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: 6,
  },
});
