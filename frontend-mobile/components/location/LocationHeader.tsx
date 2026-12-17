import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, IconButton } from '@/components/common';
import { colors, iconSizes, spacing } from '@/theme';

export interface LocationHeaderProps {
  title: string;
  subtitle?: string;
  showBackButton?: boolean;
  onBackPress?: () => void;
}

export function LocationHeader({
  title,
  subtitle,
  showBackButton = false,
  onBackPress,
}: LocationHeaderProps) {
  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        {showBackButton && onBackPress ? (
          <IconButton
            icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
            accessibilityLabel="Go back"
            variant="ghost"
            onPress={onBackPress}
          />
        ) : null}
        <View style={styles.textWrap}>
          <AppText variant="h3" numberOfLines={1}>
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="caption" color={colors.text.tertiary} numberOfLines={1}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
    backgroundColor: colors.background.primary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  textWrap: {
    flex: 1,
    gap: spacing.xxs,
  },
});
