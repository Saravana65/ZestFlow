import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { BottomSheet } from '@/components/feedback';
import { useHaptics } from '@/hooks';
import { DishSortOption, RestaurantSortOption, SearchTab } from '@/models';
import { DISH_SORT_LABELS, SORT_OPTION_LABELS } from '@/services';
import { colors, iconSizes, radius, spacing } from '@/theme';

const RESTAURANT_SORTS: RestaurantSortOption[] = [
  'relevance',
  'delivery_time',
  'rating',
  'price_low_to_high',
  'price_high_to_low',
];

const DISH_SORTS: DishSortOption[] = [
  'relevance',
  'price_low_to_high',
  'price_high_to_low',
  'bestseller',
  'restaurant_rating',
  'delivery_duration',
];

export interface SortBottomSheetProps {
  visible: boolean;
  activeTab: SearchTab;
  restaurantSort: RestaurantSortOption;
  dishSort: DishSortOption;
  onClose: () => void;
  onSelectRestaurantSort: (sort: RestaurantSortOption) => void;
  onSelectDishSort: (sort: DishSortOption) => void;
}

export function SortBottomSheet({
  visible,
  activeTab,
  restaurantSort,
  dishSort,
  onClose,
  onSelectRestaurantSort,
  onSelectDishSort,
}: SortBottomSheetProps) {
  const haptics = useHaptics();
  const options = activeTab === 'restaurants' ? RESTAURANT_SORTS : DISH_SORTS;

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Sort Results">
      <View style={styles.list}>
        {options.map((opt) => {
          const isSelected =
            activeTab === 'restaurants' ? restaurantSort === opt : dishSort === opt;
          const label =
            activeTab === 'restaurants'
              ? SORT_OPTION_LABELS[opt as RestaurantSortOption]
              : DISH_SORT_LABELS[opt as DishSortOption];

          return (
            <AnimatedPressable
              key={opt}
              onPress={() => {
                haptics.selection();
                if (activeTab === 'restaurants') {
                  onSelectRestaurantSort(opt as RestaurantSortOption);
                } else {
                  onSelectDishSort(opt as DishSortOption);
                }
                onClose();
              }}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
              style={styles.row}
            >
              <AppText
                variant={isSelected ? 'subtitle' : 'body'}
                color={isSelected ? colors.brand.primary : colors.text.primary}
              >
                {label}
              </AppText>
              <Ionicons
                name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                size={iconSizes.md}
                color={isSelected ? colors.brand.primary : colors.text.tertiary}
              />
            </AnimatedPressable>
          );
        })}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
});
