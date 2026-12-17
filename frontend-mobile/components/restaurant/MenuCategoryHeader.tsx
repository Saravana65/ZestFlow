import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { useHaptics } from '@/hooks';
import { colors, iconSizes, spacing } from '@/theme';

export interface MenuCategoryHeaderProps {
  title: string;
  itemCount: number;
  expanded: boolean;
  onToggle: () => void;
}

export function MenuCategoryHeader({
  title,
  itemCount,
  expanded,
  onToggle,
}: MenuCategoryHeaderProps) {
  const haptics = useHaptics();

  return (
    <AnimatedPressable
      onPress={() => {
        haptics.selection();
        onToggle();
      }}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityLabel={`${title}, ${itemCount} items`}
      style={styles.header}
    >
      <AppText variant="h3" numberOfLines={1} style={styles.title}>
        {title} ({itemCount})
      </AppText>
      <Ionicons
        name={expanded ? 'chevron-up' : 'chevron-down'}
        size={iconSizes.md}
        color={colors.text.primary}
      />
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  title: {
    flex: 1,
  },
});
