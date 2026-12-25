import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppButton, AppText } from '@/components/common';
import { BottomSheet } from '@/components/feedback';
import { useHaptics } from '@/hooks';
import { DietaryType, DishFilterState, RestaurantFilterState, SearchTab } from '@/models';
import {
  countActiveDishFilters,
  countActiveFilters,
  DEFAULT_DISH_FILTERS,
  DEFAULT_RESTAURANT_FILTERS,
} from '@/services';
import { colors, radius, spacing } from '@/theme';

const LOCALITIES = ['Gachibowli', 'Kondapur', 'Madhapur', 'Kukatpally', 'HITEC City', 'Jubilee Hills'];
const PRICE_CAPS = [99, 149, 199, 299];

export interface SearchFilterSheetProps {
  visible: boolean;
  activeTab: SearchTab;
  restaurantFilters: RestaurantFilterState;
  dishFilters: DishFilterState;
  onClose: () => void;
  onApplyRestaurantFilters: (next: RestaurantFilterState) => void;
  onApplyDishFilters: (next: DishFilterState) => void;
}

export function SearchFilterSheet({
  visible,
  activeTab,
  restaurantFilters,
  dishFilters,
  onClose,
  onApplyRestaurantFilters,
  onApplyDishFilters,
}: SearchFilterSheetProps) {
  const haptics = useHaptics();
  const [draftRest, setDraftRest] = useState<RestaurantFilterState>(restaurantFilters);
  const [draftDish, setDraftDish] = useState<DishFilterState>(dishFilters);

  useEffect(() => {
    if (visible) {
      setDraftRest(restaurantFilters);
      setDraftDish(dishFilters);
    }
  }, [dishFilters, restaurantFilters, visible]);

  const draftCount =
    activeTab === 'restaurants'
      ? countActiveFilters(draftRest)
      : countActiveDishFilters(draftDish);

  const toggleDietary = (diet: DietaryType) => {
    haptics.selection();
    setDraftDish((prev) => ({
      ...prev,
      dietaryTypes: prev.dietaryTypes.includes(diet)
        ? prev.dietaryTypes.filter((d) => d !== diet)
        : [...prev.dietaryTypes, diet],
    }));
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={activeTab === 'restaurants' ? 'Restaurant Filters' : 'Dish Filters'}
    >
      <ScrollView style={styles.scrollArea} showsVerticalScrollIndicator={false}>
        {activeTab === 'restaurants' ? (
          <>
            <View style={styles.section}>
              <AppText variant="subtitle">Availability & Favourites</AppText>
              <View style={styles.chipWrap}>
                <AnimatedPressable
                  onPress={() =>
                    setDraftRest((p) => ({ ...p, openOnly: !p.openOnly }))
                  }
                  style={[styles.chip, draftRest.openOnly && styles.chipActive]}
                >
                  <AppText
                    variant="captionBold"
                    color={draftRest.openOnly ? colors.text.inverse : colors.text.primary}
                  >
                    Open Now
                  </AppText>
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={() =>
                    setDraftRest((p) => ({ ...p, favoritesOnly: !p.favoritesOnly }))
                  }
                  style={[styles.chip, draftRest.favoritesOnly && styles.chipActive]}
                >
                  <AppText
                    variant="captionBold"
                    color={draftRest.favoritesOnly ? colors.text.inverse : colors.text.primary}
                  >
                    Favourites Only
                  </AppText>
                </AnimatedPressable>
                <AnimatedPressable
                  onPress={() =>
                    setDraftRest((p) => ({ ...p, pureVegOnly: !p.pureVegOnly }))
                  }
                  style={[styles.chip, draftRest.pureVegOnly && styles.chipActive]}
                >
                  <AppText
                    variant="captionBold"
                    color={draftRest.pureVegOnly ? colors.text.inverse : colors.text.primary}
                  >
                    Pure Veg
                  </AppText>
                </AnimatedPressable>
              </View>
            </View>

            <View style={styles.section}>
              <AppText variant="subtitle">Hyderabad Locality (Demo)</AppText>
              <View style={styles.chipWrap}>
                {LOCALITIES.map((loc) => {
                  const selected = draftRest.locality === loc;
                  return (
                    <AnimatedPressable
                      key={loc}
                      onPress={() =>
                        setDraftRest((p) => ({
                          ...p,
                          locality: p.locality === loc ? null : loc,
                        }))
                      }
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <AppText
                        variant="captionBold"
                        color={selected ? colors.text.inverse : colors.text.primary}
                      >
                        {loc}
                      </AppText>
                    </AnimatedPressable>
                  );
                })}
              </View>
            </View>
          </>
        ) : (
          <>
            <View style={styles.section}>
              <AppText variant="subtitle">Dietary Classification</AppText>
              <View style={styles.chipWrap}>
                {(['veg', 'non_veg', 'egg'] as DietaryType[]).map((diet) => {
                  const selected = draftDish.dietaryTypes.includes(diet);
                  const label =
                    diet === 'veg' ? 'Veg' : diet === 'non_veg' ? 'Non-Veg' : 'Egg';
                  return (
                    <AnimatedPressable
                      key={diet}
                      onPress={() => toggleDietary(diet)}
                      style={[styles.chip, selected && styles.chipActive]}
                    >
                      <AppText
                        variant="captionBold"
                        color={selected ? colors.text.inverse : colors.text.primary}
                      >
                        {label}
                      </AppText>
                    </AnimatedPressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.section}>
              <AppText variant="subtitle">Maximum Dish Price (Demo)</AppText>
              <View style={styles.chipWrap}>
                {PRICE_CAPS.map((cap) => {
                  const selected = draftDish.maxPrice === cap;
                  return (
                    <AnimatedPressable
                      key={cap}
                      onPress={() =>
                        setDraftDish((p) => ({
                          ...p,
                          maxPrice: p.maxPrice === cap ? null : cap,
                        }))
                      }
                      style={[styles.chip, selected && styles.chipActive]}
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
              <AppText variant="subtitle">Dish Attributes</AppText>
              <View style={styles.chipWrap}>
                <AnimatedPressable
                  onPress={() =>
                    setDraftDish((p) => ({ ...p, bestsellersOnly: !p.bestsellersOnly }))
                  }
                  style={[styles.chip, draftDish.bestsellersOnly && styles.chipActive]}
                >
                  <AppText
                    variant="captionBold"
                    color={draftDish.bestsellersOnly ? colors.text.inverse : colors.text.primary}
                  >
                    Bestsellers
                  </AppText>
                </AnimatedPressable>

                <AnimatedPressable
                  onPress={() =>
                    setDraftDish((p) => ({ ...p, availableOnly: !p.availableOnly }))
                  }
                  style={[styles.chip, draftDish.availableOnly && styles.chipActive]}
                >
                  <AppText
                    variant="captionBold"
                    color={draftDish.availableOnly ? colors.text.inverse : colors.text.primary}
                  >
                    Available Only
                  </AppText>
                </AnimatedPressable>

                <AnimatedPressable
                  onPress={() =>
                    setDraftDish((p) => ({
                      ...p,
                      customizableOnly: !p.customizableOnly,
                    }))
                  }
                  style={[styles.chip, draftDish.customizableOnly && styles.chipActive]}
                >
                  <AppText
                    variant="captionBold"
                    color={draftDish.customizableOnly ? colors.text.inverse : colors.text.primary}
                  >
                    Customizable
                  </AppText>
                </AnimatedPressable>
              </View>
            </View>
          </>
        )}
      </ScrollView>

      <View style={styles.footerRow}>
        <AppButton
          label="Clear All"
          variant="outline"
          onPress={() => {
            if (activeTab === 'restaurants') setDraftRest(DEFAULT_RESTAURANT_FILTERS);
            else setDraftDish(DEFAULT_DISH_FILTERS);
          }}
          style={styles.footerBtn}
        />
        <AppButton
          label={`Apply${draftCount > 0 ? ` (${draftCount})` : ''}`}
          onPress={() => {
            haptics.success();
            if (activeTab === 'restaurants') onApplyRestaurantFilters(draftRest);
            else onApplyDishFilters(draftDish);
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
    maxHeight: 340,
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
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.background.primary,
  },
  chipActive: {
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
