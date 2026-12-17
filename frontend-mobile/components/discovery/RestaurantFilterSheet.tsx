import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppButton, AppText } from '@/components/common';
import { BottomSheet } from '@/components/feedback';
import { useHaptics } from '@/hooks';
import { RestaurantFilterState, RestaurantSortOption } from '@/models';
import {
  countActiveFilters,
  DEFAULT_RESTAURANT_FILTERS,
  SORT_OPTION_LABELS,
} from '@/services';
import { colors, radius, spacing } from '@/theme';

const CUISINE_OPTIONS = [
  'Biryani',
  'Pizzas',
  'Burgers',
  'South Indian',
  'Chinese',
  'North Indian',
  'Desserts',
];

const SORT_KEYS: RestaurantSortOption[] = [
  'relevance',
  'delivery_time',
  'rating',
  'price_low_to_high',
  'price_high_to_low',
];

export interface RestaurantFilterSheetProps {
  visible: boolean;
  filters: RestaurantFilterState;
  sortBy: RestaurantSortOption;
  onClose: () => void;
  onApply: (nextFilters: RestaurantFilterState, nextSort: RestaurantSortOption) => void;
}

export function RestaurantFilterSheet({
  visible,
  filters,
  sortBy,
  onClose,
  onApply,
}: RestaurantFilterSheetProps) {
  const haptics = useHaptics();
  const [draftFilters, setDraftFilters] = useState<RestaurantFilterState>(filters);
  const [draftSort, setDraftSort] = useState<RestaurantSortOption>(sortBy);

  useEffect(() => {
    if (visible) {
      setDraftFilters(filters);
      setDraftSort(sortBy);
    }
  }, [filters, sortBy, visible]);

  const draftCount = countActiveFilters(draftFilters);

  const toggleCuisine = (cuisine: string) => {
    haptics.selection();
    setDraftFilters((prev) => ({
      ...prev,
      cuisines: prev.cuisines.includes(cuisine)
        ? prev.cuisines.filter((c) => c !== cuisine)
        : [...prev.cuisines, cuisine],
    }));
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Filter & Sort">
      <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false}>
        <View style={styles.section}>
          <AppText variant="subtitle">Sort By</AppText>
          <View style={styles.chipWrap}>
            {SORT_KEYS.map((key) => {
              const selected = draftSort === key;
              return (
                <AnimatedPressable
                  key={key}
                  onPress={() => {
                    haptics.selection();
                    setDraftSort(key);
                  }}
                  style={[styles.optionChip, selected && styles.optionChipActive]}
                >
                  <AppText
                    variant="captionBold"
                    color={selected ? colors.text.inverse : colors.text.primary}
                  >
                    {SORT_OPTION_LABELS[key]}
                  </AppText>
                </AnimatedPressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <AppText variant="subtitle">Dietary & Offers</AppText>
          <View style={styles.chipWrap}>
            <AnimatedPressable
              onPress={() => {
                haptics.selection();
                setDraftFilters((p) => ({ ...p, pureVegOnly: !p.pureVegOnly }));
              }}
              style={[
                styles.optionChip,
                draftFilters.pureVegOnly && styles.optionChipActive,
              ]}
            >
              <AppText
                variant="captionBold"
                color={draftFilters.pureVegOnly ? colors.text.inverse : colors.text.primary}
              >
                Pure Veg Only
              </AppText>
            </AnimatedPressable>

            <AnimatedPressable
              onPress={() => {
                haptics.selection();
                setDraftFilters((p) => ({ ...p, hasOffersOnly: !p.hasOffersOnly }));
              }}
              style={[
                styles.optionChip,
                draftFilters.hasOffersOnly && styles.optionChipActive,
              ]}
            >
              <AppText
                variant="captionBold"
                color={draftFilters.hasOffersOnly ? colors.text.inverse : colors.text.primary}
              >
                Has Demo Offers
              </AppText>
            </AnimatedPressable>
          </View>
        </View>

        <View style={styles.section}>
          <AppText variant="subtitle">Minimum Rating</AppText>
          <View style={styles.chipWrap}>
            {[4.0, 4.3, 4.5].map((ratingVal) => {
              const selected = draftFilters.minRating === ratingVal;
              return (
                <AnimatedPressable
                  key={ratingVal}
                  onPress={() => {
                    haptics.selection();
                    setDraftFilters((p) => ({
                      ...p,
                      minRating: p.minRating === ratingVal ? null : ratingVal,
                    }));
                  }}
                  style={[styles.optionChip, selected && styles.optionChipActive]}
                >
                  <AppText
                    variant="captionBold"
                    color={selected ? colors.text.inverse : colors.text.primary}
                  >
                    {ratingVal.toFixed(1)}+
                  </AppText>
                </AnimatedPressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <AppText variant="subtitle">Demo Cost for Two</AppText>
          <View style={styles.chipWrap}>
            {[250, 350, 500].map((cap) => {
              const selected = draftFilters.maxCostForTwo === cap;
              return (
                <AnimatedPressable
                  key={cap}
                  onPress={() => {
                    haptics.selection();
                    setDraftFilters((p) => ({
                      ...p,
                      maxCostForTwo: p.maxCostForTwo === cap ? null : cap,
                    }));
                  }}
                  style={[styles.optionChip, selected && styles.optionChipActive]}
                >
                  <AppText
                    variant="captionBold"
                    color={selected ? colors.text.inverse : colors.text.primary}
                  >
                    Under ₹{cap}
                  </AppText>
                </AnimatedPressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <AppText variant="subtitle">Delivery Time</AppText>
          <View style={styles.chipWrap}>
            {[20, 25].map((mins) => {
              const selected = draftFilters.maxDeliveryMinutes === mins;
              return (
                <AnimatedPressable
                  key={mins}
                  onPress={() => {
                    haptics.selection();
                    setDraftFilters((p) => ({
                      ...p,
                      maxDeliveryMinutes: p.maxDeliveryMinutes === mins ? null : mins,
                    }));
                  }}
                  style={[styles.optionChip, selected && styles.optionChipActive]}
                >
                  <AppText
                    variant="captionBold"
                    color={selected ? colors.text.inverse : colors.text.primary}
                  >
                    Under {mins} mins
                  </AppText>
                </AnimatedPressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <AppText variant="subtitle">Cuisines</AppText>
          <View style={styles.chipWrap}>
            {CUISINE_OPTIONS.map((cuisine) => {
              const selected = draftFilters.cuisines.includes(cuisine);
              return (
                <AnimatedPressable
                  key={cuisine}
                  onPress={() => toggleCuisine(cuisine)}
                  style={[styles.optionChip, selected && styles.optionChipActive]}
                >
                  <AppText
                    variant="captionBold"
                    color={selected ? colors.text.inverse : colors.text.primary}
                  >
                    {cuisine}
                  </AppText>
                </AnimatedPressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <View style={styles.footerRow}>
        <AppButton
          label="Clear All"
          variant="outline"
          onPress={() => {
            setDraftFilters(DEFAULT_RESTAURANT_FILTERS);
            setDraftSort('relevance');
          }}
          style={styles.footerBtn}
        />
        <AppButton
          label={`Apply${draftCount > 0 ? ` (${draftCount})` : ''}`}
          onPress={() => {
            haptics.success();
            onApply(draftFilters, draftSort);
            onClose();
          }}
          style={styles.footerBtn}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scrollArea: {
    maxHeight: 360,
  },
  section: {
    marginBottom: spacing.base,
    gap: spacing.sm,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  optionChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.background.primary,
  },
  optionChipActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  footerRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
  },
  footerBtn: {
    flex: 1,
  },
});
