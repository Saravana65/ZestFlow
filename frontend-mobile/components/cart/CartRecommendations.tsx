import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { SectionHeader } from '@/components/common';
import { PopularDishCard } from '@/components/food';
import { FoodItem } from '@/models';
import { spacing } from '@/theme';

export interface CartRecommendationsProps {
  items: FoodItem[];
  onPressItem: (item: FoodItem) => void;
}

export function CartRecommendations({
  items,
  onPressItem,
}: CartRecommendationsProps) {
  if (items.length === 0) return null;

  return (
    <View style={styles.wrapper}>
      <SectionHeader
        title="Complete Your Meal"
        subtitle="Available additions from this kitchen"
      />
      <FlatList
        data={items}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => `cart-rec-${item.id}`}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <PopularDishCard item={item} width={164} onPress={onPressItem} />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm,
  },
  list: {
    gap: spacing.md,
  },
});
