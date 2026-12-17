import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common';
import { CustomizationSelection } from '@/models';
import { colors, spacing } from '@/theme';

export interface CustomizationSummaryProps {
  selections: CustomizationSelection[];
  compact?: boolean;
}

export function CustomizationSummary({
  selections,
  compact = false,
}: CustomizationSummaryProps) {
  const flatNames = selections.flatMap((s) => s.optionNames);
  if (flatNames.length === 0) return null;

  return (
    <View style={styles.wrap}>
      <AppText
        variant="caption"
        color={colors.text.secondary}
        numberOfLines={compact ? 2 : undefined}
      >
        {flatNames.join(' • ')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingVertical: spacing.xxs,
  },
});
