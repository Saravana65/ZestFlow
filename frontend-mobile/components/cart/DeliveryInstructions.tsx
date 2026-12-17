import React from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { useHaptics } from '@/hooks';
import { colors, radius, spacing, typographyVariants } from '@/theme';

const DELIVERY_PRESETS = [
  'Deliver near the campus gate',
  'Meet at the hostel entrance',
  'Call on arrival',
  'Leave at pickup point',
];

export interface DeliveryInstructionsProps {
  value: string;
  onChangeText: (text: string) => void;
}

export function DeliveryInstructions({ value, onChangeText }: DeliveryInstructionsProps) {
  const haptics = useHaptics();

  return (
    <View style={styles.card}>
      <AppText variant="subtitle">Delivery Instructions (Demo)</AppText>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.presetRow}
      >
        {DELIVERY_PRESETS.map((preset) => {
          const selected = value === preset;
          return (
            <AnimatedPressable
              key={preset}
              onPress={() => {
                haptics.selection();
                onChangeText(selected ? '' : preset);
              }}
              style={[styles.presetChip, selected && styles.presetChipActive]}
            >
              <AppText
                variant="captionBold"
                color={selected ? colors.brand.primary : colors.text.secondary}
              >
                {preset}
              </AppText>
            </AnimatedPressable>
          );
        })}
      </ScrollView>

      <TextInput
        value={value}
        onChangeText={(text) => onChangeText(text.slice(0, 140))}
        placeholder="Optional campus/hostel drop note..."
        placeholderTextColor={colors.text.tertiary}
        maxLength={140}
        style={[typographyVariants.bodySmall, styles.input]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.background.primary,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: spacing.md,
    gap: spacing.sm,
  },
  presetRow: {
    gap: spacing.xs,
  },
  presetChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.surface.muted,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  presetChipActive: {
    backgroundColor: colors.brand.primaryTint,
    borderColor: colors.brand.primary,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text.primary,
    backgroundColor: colors.surface.muted,
  },
});
