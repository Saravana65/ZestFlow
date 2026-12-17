import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { useHaptics } from '@/hooks';
import {
  DishFilterState,
  DishSortOption,
  RestaurantFilterState,
  RestaurantSortOption,
  SearchTab,
} from '@/models';
import {
  countActiveDishFilters,
  countActiveFilters,
  DISH_SORT_LABELS,
  SORT_OPTION_LABELS,
} from '@/services';
import { colors, iconSizes, layout, radius, spacing } from '@/theme';

export interface SearchFilterBarProps {
  activeTab: SearchTab;
  restaurantFilters: RestaurantFilterState;
  dishFilters: DishFilterState;
  restaurantSort: RestaurantSortOption;
  dishSort: DishSortOption;
  interpretedBudgetPrice?: number | null;
  onClearBudgetHint?: () => void;
  onOpenFilterSheet: () => void;
  onOpenSortSheet: () => void;
  onChangeRestaurantFilters: (next: RestaurantFilterState) => void;
  onChangeDishFilters: (next: DishFilterState) => void;
  onResetAll: () => void;
}

export function SearchFilterBar({
  activeTab,
  restaurantFilters,
  dishFilters,
  restaurantSort,
  dishSort,
  interpretedBudgetPrice,
  onClearBudgetHint,
  onOpenFilterSheet,
  onOpenSortSheet,
  onChangeRestaurantFilters,
  onChangeDishFilters,
  onResetAll,
}: SearchFilterBarProps) {
  const haptics = useHaptics();
  const activeCount =
    activeTab === 'restaurants'
      ? countActiveFilters(restaurantFilters)
      : countActiveDishFilters(dishFilters);

  const sortLabel =
    activeTab === 'restaurants'
      ? restaurantSort === 'relevance'
        ? 'Sort'
        : SORT_OPTION_LABELS[restaurantSort]
      : dishSort === 'relevance'
        ? 'Sort'
        : DISH_SORT_LABELS[dishSort];

  const isSortActive =
    activeTab === 'restaurants'
      ? restaurantSort !== 'relevance'
      : dishSort !== 'relevance';

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      {interpretedBudgetPrice ? (
        <AnimatedPressable
          onPress={onClearBudgetHint}
          hapticFeedback
          style={styles.budgetChip}
        >
          <AppText variant="captionBold" color={colors.brand.primary}>
            Under ₹{interpretedBudgetPrice} ×
          </AppText>
        </AnimatedPressable>
      ) : null}

      <AnimatedPressable
        onPress={() => {
          haptics.light();
          onOpenFilterSheet();
        }}
        style={[styles.chip, activeCount > 0 && styles.chipActive]}
      >
        <Ionicons
          name="options-outline"
          size={iconSizes.sm}
          color={activeCount > 0 ? colors.text.inverse : colors.text.primary}
        />
        <AppText
          variant="captionBold"
          color={activeCount > 0 ? colors.text.inverse : colors.text.primary}
        >
          Filters{activeCount > 0 ? ` (${activeCount})` : ''}
        </AppText>
      </AnimatedPressable>

      <AnimatedPressable
        onPress={() => {
          haptics.light();
          onOpenSortSheet();
        }}
        style={[styles.chip, isSortActive && styles.chipActive]}
      >
        <AppText
          variant="captionBold"
          color={isSortActive ? colors.text.inverse : colors.text.primary}
        >
          {sortLabel}
        </AppText>
        <Ionicons
          name="chevron-down"
          size={iconSizes.xs}
          color={isSortActive ? colors.text.inverse : colors.text.primary}
        />
      </AnimatedPressable>

      {activeTab === 'restaurants' ? (
        <>
          <AnimatedPressable
            onPress={() => {
              haptics.selection();
              onChangeRestaurantFilters({
                ...restaurantFilters,
                pureVegOnly: !restaurantFilters.pureVegOnly,
              });
            }}
            style={[styles.chip, restaurantFilters.pureVegOnly && styles.chipActive]}
          >
            <AppText
              variant="captionBold"
              color={restaurantFilters.pureVegOnly ? colors.text.inverse : colors.text.primary}
            >
              Pure Veg
            </AppText>
          </AnimatedPressable>

          <AnimatedPressable
            onPress={() => {
              haptics.selection();
              onChangeRestaurantFilters({
                ...restaurantFilters,
                openOnly: !restaurantFilters.openOnly,
              });
            }}
            style={[styles.chip, restaurantFilters.openOnly && styles.chipActive]}
          >
            <AppText
              variant="captionBold"
              color={restaurantFilters.openOnly ? colors.text.inverse : colors.text.primary}
            >
              Open Now
            </AppText>
          </AnimatedPressable>

          <AnimatedPressable
            onPress={() => {
              haptics.selection();
              onChangeRestaurantFilters({
                ...restaurantFilters,
                minRating: restaurantFilters.minRating === 4.0 ? null : 4.0,
              });
            }}
            style={[styles.chip, restaurantFilters.minRating === 4.0 && styles.chipActive]}
          >
            <AppText
              variant="captionBold"
              color={
                restaurantFilters.minRating === 4.0 ? colors.text.inverse : colors.text.primary
              }
            >
              Ratings 4.0+
            </AppText>
          </AnimatedPressable>
        </>
      ) : (
        <>
          <AnimatedPressable
            onPress={() => {
              haptics.selection();
              const hasVeg = dishFilters.dietaryTypes.includes('veg');
              onChangeDishFilters({
                ...dishFilters,
                dietaryTypes: hasVeg
                  ? dishFilters.dietaryTypes.filter((d) => d !== 'veg')
                  : [...dishFilters.dietaryTypes, 'veg'],
              });
            }}
            style={[
              styles.chip,
              dishFilters.dietaryTypes.includes('veg') && styles.chipActive,
            ]}
          >
            <AppText
              variant="captionBold"
              color={
                dishFilters.dietaryTypes.includes('veg')
                  ? colors.text.inverse
                  : colors.text.primary
              }
            >
              Veg
            </AppText>
          </AnimatedPressable>

          <AnimatedPressable
            onPress={() => {
              haptics.selection();
              onChangeDishFilters({
                ...dishFilters,
                bestsellersOnly: !dishFilters.bestsellersOnly,
              });
            }}
            style={[styles.chip, dishFilters.bestsellersOnly && styles.chipActive]}
          >
            <AppText
              variant="captionBold"
              color={dishFilters.bestsellersOnly ? colors.text.inverse : colors.text.primary}
            >
              Bestseller
            </AppText>
          </AnimatedPressable>

          <AnimatedPressable
            onPress={() => {
              haptics.selection();
              onChangeDishFilters({
                ...dishFilters,
                availableOnly: !dishFilters.availableOnly,
              });
            }}
            style={[styles.chip, dishFilters.availableOnly && styles.chipActive]}
          >
            <AppText
              variant="captionBold"
              color={dishFilters.availableOnly ? colors.text.inverse : colors.text.primary}
            >
              Available Now
            </AppText>
          </AnimatedPressable>
        </>
      )}

      {activeCount > 0 || isSortActive ? (
        <AnimatedPressable onPress={onResetAll} style={styles.resetChip}>
          <View style={styles.resetInner}>
            <Ionicons name="close" size={iconSizes.xs} color={colors.brand.primary} />
            <AppText variant="captionBold" color={colors.brand.primary}>
              Clear
            </AppText>
          </View>
        </AnimatedPressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: layout.screenHorizontal,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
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
  chipActive: {
    backgroundColor: colors.brand.secondary,
    borderColor: colors.brand.secondary,
  },
  budgetChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.brand.primaryTint,
    borderWidth: 1,
    borderColor: colors.brand.primary,
  },
  resetChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.brand.primaryTint,
  },
  resetInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
  },
});
