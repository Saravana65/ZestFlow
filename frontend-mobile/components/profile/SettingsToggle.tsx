import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { SquashToggle } from '@/components/motion/SquashToggle';
import { colors, spacing } from '@/theme';

export interface SettingsToggleProps {
  title: string;
  subtitle?: string;
  value: boolean;
  onValueChange: (val: boolean) => void;
  showDivider?: boolean;
  testID?: string;
}

export function SettingsToggle({
  title,
  subtitle,
  value,
  onValueChange,
  showDivider = true,
  testID,
}: SettingsToggleProps) {
  return (
    <View style={[styles.row, showDivider && styles.divider]}>
      <View style={styles.textCol}>
        <AppText variant="bodyMedium">{title}</AppText>
        {subtitle ? (
          <AppText variant="caption" color={colors.text.secondary}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <SquashToggle
        value={value}
        onValueChange={onValueChange}
        accessibilityLabel={title}
        testID={testID}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
});
