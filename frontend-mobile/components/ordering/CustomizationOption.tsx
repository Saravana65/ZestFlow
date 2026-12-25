import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { useHaptics } from '@/hooks';
import { CustomizationOption } from '@/models';
import { colors, iconSizes, radius, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface CustomizationOptionRowProps {
  option: CustomizationOption;
  selectionType: 'single' | 'multiple';
  selected: boolean;
  onToggle: (optionId: string) => void;
}

export function CustomizationOptionRow({
  option,
  selectionType,
  selected,
  onToggle,
}: CustomizationOptionRowProps) {
  const haptics = useHaptics();
  const disabled = !option.isAvailable;

  const iconName =
    selectionType === 'single'
      ? selected
        ? 'radio-button-on'
        : 'radio-button-off'
      : selected
        ? 'checkbox'
        : 'square-outline';

  return (
    <AnimatedPressable
      disabled={disabled}
      onPress={() => {
        haptics.selection();
        onToggle(option.id);
      }}
      accessibilityRole={selectionType === 'single' ? 'radio' : 'checkbox'}
      accessibilityState={{ checked: selected, disabled }}
      accessibilityLabel={`${option.name}, ${option.additionalPrice > 0 ? `+${formatINR(option.additionalPrice)}` : 'Included'}${disabled ? ', unavailable' : ''}`}
      style={[styles.row, disabled && styles.disabledRow]}
    >
      <View style={styles.leftRow}>
        <Ionicons
          name={iconName}
          size={iconSizes.md}
          color={
            disabled
              ? colors.text.muted
              : selected
                ? colors.brand.primary
                : colors.text.tertiary
          }
        />
        <AppText
          variant={selected ? 'subtitle' : 'body'}
          color={disabled ? colors.text.muted : colors.text.primary}
          numberOfLines={2}
          style={styles.label}
        >
          {option.name}
        </AppText>
      </View>

      <AppText
        variant="captionBold"
        color={disabled ? colors.text.muted : colors.text.secondary}
      >
        {option.additionalPrice > 0
          ? `+${formatINR(option.additionalPrice)}`
          : 'Included'}
      </AppText>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  disabledRow: {
    opacity: 0.55,
  },
  leftRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  label: {
    flex: 1,
  },
});
