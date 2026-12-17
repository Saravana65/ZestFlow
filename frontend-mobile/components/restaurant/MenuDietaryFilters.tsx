import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { useHaptics } from '@/hooks';
import { DietaryType } from '@/models';
import { MenuFilterState } from '@/services';
import { colors, radius, spacing } from '@/theme';

export interface MenuDietaryFiltersProps {
  filters: MenuFilterState;
  onChange: (next: MenuFilterState) => void;
}

export function MenuDietaryFilters({ filters, onChange }: MenuDietaryFiltersProps) {
  const haptics = useHaptics();

  const toggleDiet = (diet: DietaryType) => {
    haptics.selection();
    const exists = filters.dietaryTypes.includes(diet);
    onChange({
      ...filters,
      dietaryTypes: exists
        ? filters.dietaryTypes.filter((d) => d !== diet)
        : [...filters.dietaryTypes, diet],
    });
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {(
        [
          { key: 'veg', label: 'Veg', dotColor: colors.dietary.veg },
          { key: 'non_veg', label: 'Non-Veg', dotColor: colors.dietary.nonVeg },
          { key: 'egg', label: 'Egg', dotColor: colors.dietary.egg },
        ] as { key: DietaryType; label: string; dotColor: string }[]
      ).map((item) => {
        const selected = filters.dietaryTypes.includes(item.key);
        return (
          <AnimatedPressable
            key={item.key}
            onPress={() => toggleDiet(item.key)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[styles.chip, selected && styles.chipSelected]}
          >
            <View style={[styles.dotBox, { borderColor: item.dotColor }]}>
              <View style={[styles.dot, { backgroundColor: item.dotColor }]} />
            </View>
            <AppText
              variant="captionBold"
              color={selected ? colors.text.inverse : colors.text.primary}
            >
              {item.label}
            </AppText>
          </AnimatedPressable>
        );
      })}

      <AnimatedPressable
        onPress={() => {
          haptics.selection();
          onChange({ ...filters, bestsellersOnly: !filters.bestsellersOnly });
        }}
        accessibilityRole="button"
        accessibilityState={{ selected: filters.bestsellersOnly }}
        style={[styles.chip, filters.bestsellersOnly && styles.chipSelected]}
      >
        <AppText
          variant="captionBold"
          color={filters.bestsellersOnly ? colors.text.inverse : colors.text.primary}
        >
          Bestseller
        </AppText>
      </AnimatedPressable>

      <AnimatedPressable
        onPress={() => {
          haptics.selection();
          onChange({ ...filters, availableOnly: !filters.availableOnly });
        }}
        accessibilityRole="button"
        accessibilityState={{ selected: filters.availableOnly }}
        style={[styles.chip, filters.availableOnly && styles.chipSelected]}
      >
        <AppText
          variant="captionBold"
          color={filters.availableOnly ? colors.text.inverse : colors.text.primary}
        >
          Available Only
        </AppText>
      </AnimatedPressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.background.primary,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  chipSelected: {
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
  },
  dotBox: {
    width: 12,
    height: 12,
    borderWidth: 1.5,
    borderRadius: radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background.primary,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radius.pill,
  },
});
