import React from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { useHaptics } from '@/hooks';
import { colors, radius, spacing, typographyVariants } from '@/theme';

const COOKING_PRESETS = [
  'Less spicy',
  'Extra spicy',
  'No onions',
  'Pack separately',
];

export interface CookingInstructionsProps {
  value: string;
  onChangeText: (text: string) => void;
}

export function CookingInstructions({ value, onChangeText }: CookingInstructionsProps) {
  const haptics = useHaptics();

  const appendPreset = (preset: string) => {
    haptics.selection();
    if (value.toLowerCase().includes(preset.toLowerCase())) return;
    const next = value.trim() ? `${value.trim()}, ${preset}` : preset;
    onChangeText(next.slice(0, 140));
  };

  return (
    <View style={styles.card}>
      <AppText variant="subtitle">Cooking Instructions (Demo)</AppText>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.presetRow}
      >
        {COOKING_PRESETS.map((preset) => (
          <AnimatedPressable
            key={preset}
            onPress={() => appendPreset(preset)}
            style={styles.presetChip}
          >
            <AppText variant="captionBold" color={colors.text.secondary}>
              + {preset}
            </AppText>
          </AnimatedPressable>
        ))}
      </ScrollView>

      <TextInput
        value={value}
        onChangeText={(text) => onChangeText(text.slice(0, 140))}
        placeholder="Add optional cooking note (max 140 chars)"
        placeholderTextColor={colors.text.tertiary}
        maxLength={140}
        style={[typographyVariants.bodySmall, styles.input]}
      />

      <AppText variant="caption" color={colors.text.tertiary}>
        Demonstration preferences only — not guaranteed by restaurants or allergy-safe.
      </AppText>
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
