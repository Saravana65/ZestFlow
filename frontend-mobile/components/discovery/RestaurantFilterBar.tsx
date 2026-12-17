import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { useHaptics } from '@/hooks';
import { RestaurantFilterState, RestaurantSortOption } from '@/models';
import { countActiveFilters, SORT_OPTION_LABELS } from '@/services';
import { colors, iconSizes, layout, radius, spacing } from '@/theme';

export interface RestaurantFilterBarProps {
  filters: RestaurantFilterState;
  sortBy: RestaurantSortOption;
  onOpenSheet: () => void;
  onChangeFilters: (next: RestaurantFilterState) => void;
  onResetFilters: () => void;
}

export function RestaurantFilterBar({
  filters,
  sortBy,
  onOpenSheet,
  onChangeFilters,
  onResetFilters,
}: RestaurantFilterBarProps) {
  const haptics = useHaptics();
  const activeCount = countActiveFilters(filters);

  const toggleChip = (patch: Partial<RestaurantFilterState>) => {
    haptics.selection();
    onChangeFilters({ ...filters, ...patch });
  };

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      <AnimatedPressable
        onPress={() => {
          haptics.light();
          onOpenSheet();
        }}
        accessibilityRole="button"
        accessibilityLabel={`Open filters, ${activeCount} active`}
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
          Filter{activeCount > 0 ? ` (${activeCount})` : ''}
        </AppText>
      </AnimatedPressable>

      <AnimatedPressable
        onPress={() => {
          haptics.light();
          onOpenSheet();
        }}
        accessibilityRole="button"
        accessibilityLabel={`Sort by ${SORT_OPTION_LABELS[sortBy]}`}
        style={[styles.chip, sortBy !== 'relevance' && styles.chipActive]}
      >
        <AppText
          variant="captionBold"
          color={sortBy !== 'relevance' ? colors.text.inverse : colors.text.primary}
        >
          {sortBy === 'relevance' ? 'Sort by' : SORT_OPTION_LABELS[sortBy]}
        </AppText>
        <Ionicons
          name="chevron-down"
          size={iconSizes.xs}
          color={sortBy !== 'relevance' ? colors.text.inverse : colors.text.primary}
        />
      </AnimatedPressable>

      <AnimatedPressable
        onPress={() =>
          toggleChip({
            maxDeliveryMinutes: filters.maxDeliveryMinutes === 20 ? null : 20,
          })
        }
        accessibilityRole="button"
        accessibilityState={{ selected: filters.maxDeliveryMinutes === 20 }}
        style={[styles.chip, filters.maxDeliveryMinutes === 20 && styles.chipActive]}
      >
        <AppText
          variant="captionBold"
          color={
            filters.maxDeliveryMinutes === 20 ? colors.text.inverse : colors.text.primary
          }
        >
          Fast Delivery
        </AppText>
      </AnimatedPressable>

      <AnimatedPressable
        onPress={() => toggleChip({ pureVegOnly: !filters.pureVegOnly })}
        accessibilityRole="button"
        accessibilityState={{ selected: filters.pureVegOnly }}
        style={[styles.chip, filters.pureVegOnly && styles.chipActive]}
      >
        <AppText
          variant="captionBold"
          color={filters.pureVegOnly ? colors.text.inverse : colors.text.primary}
        >
          Pure Veg
        </AppText>
      </AnimatedPressable>

      <AnimatedPressable
        onPress={() =>
          toggleChip({ minRating: filters.minRating === 4.0 ? null : 4.0 })
        }
        accessibilityRole="button"
        accessibilityState={{ selected: filters.minRating === 4.0 }}
        style={[styles.chip, filters.minRating === 4.0 && styles.chipActive]}
      >
        <AppText
          variant="captionBold"
          color={filters.minRating === 4.0 ? colors.text.inverse : colors.text.primary}
        >
          Ratings 4.0+
        </AppText>
      </AnimatedPressable>

      <AnimatedPressable
        onPress={() => toggleChip({ hasOffersOnly: !filters.hasOffersOnly })}
        accessibilityRole="button"
        accessibilityState={{ selected: filters.hasOffersOnly }}
        style={[styles.chip, filters.hasOffersOnly && styles.chipActive]}
      >
        <AppText
          variant="captionBold"
          color={filters.hasOffersOnly ? colors.text.inverse : colors.text.primary}
        >
          Offers
        </AppText>
      </AnimatedPressable>

      <AnimatedPressable
        onPress={() =>
          toggleChip({
            maxCostForTwo: filters.maxCostForTwo === 280 ? null : 280,
          })
        }
        accessibilityRole="button"
        accessibilityState={{ selected: filters.maxCostForTwo === 280 }}
        style={[styles.chip, filters.maxCostForTwo === 280 && styles.chipActive]}
      >
        <AppText
          variant="captionBold"
          color={
            filters.maxCostForTwo === 280 ? colors.text.inverse : colors.text.primary
          }
        >
          Under ₹280
        </AppText>
      </AnimatedPressable>

      {activeCount > 0 || sortBy !== 'relevance' ? (
        <AnimatedPressable
          onPress={() => {
            haptics.light();
            onResetFilters();
          }}
          accessibilityRole="button"
          accessibilityLabel="Reset filters"
          style={styles.resetChip}
        >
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
