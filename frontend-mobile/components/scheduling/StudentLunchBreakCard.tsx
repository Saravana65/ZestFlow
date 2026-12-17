import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { DEFAULT_LUNCH_BREAK_PRESETS } from '@/data/schedulingScenarios';
import { useHaptics } from '@/hooks';
import { LunchBreakPreset } from '@/models';
import { colors, radius, spacing } from '@/theme';

export interface StudentLunchBreakCardProps {
  selectedPresetId: string | null;
  onSelectPreset: (preset: LunchBreakPreset) => void;
}

export function StudentLunchBreakCard({
  selectedPresetId,
  onSelectPreset,
}: StudentLunchBreakCardProps) {
  const { selection } = useHaptics();

  return (
    <View style={styles.wrapper} testID="student-lunch-break-card">
      <AppText variant="captionBold" color={colors.text.secondary}>
        CAMPUS BREAK PRESETS
      </AppText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {DEFAULT_LUNCH_BREAK_PRESETS.map((preset) => {
          const active = preset.id === selectedPresetId;
          return (
            <AnimatedPressable
              key={preset.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                selection();
                onSelectPreset(preset);
              }}
              style={[styles.chip, active && styles.chipActive]}
              testID={`lunch-preset-${preset.id}`}
            >
              <Ionicons
                name="restaurant-outline"
                size={14}
                color={active ? colors.brand.primaryDark : colors.text.secondary}
              />
              <View>
                <AppText
                  variant="captionBold"
                  color={active ? colors.brand.primaryDark : colors.text.primary}
                >
                  {preset.label}
                </AppText>
                <AppText variant="badge" color={colors.text.tertiary}>
                  {preset.subtitle}
                </AppText>
              </View>
            </AnimatedPressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs,
  },
  row: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.muted,
  },
  chipActive: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.brand.primaryTint,
  },
});
