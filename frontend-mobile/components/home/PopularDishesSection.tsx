import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { SectionHeader } from '@/components/common';
import { PopularDishCard } from '@/components/food/PopularDishCard';
import { FoodItem } from '@/models';
import { layout, spacing } from '@/theme';

export interface PopularDishesSectionProps {
  title?: string;
  subtitle?: string;
  dishes: FoodItem[];
  onDishPress?: (dish: FoodItem) => void;
}

export function PopularDishesSection({
  title = 'Popular Dishes Around Campus',
  subtitle = 'Demonstration prices & quick add',
  dishes,
  onDishPress,
}: PopularDishesSectionProps) {
  if (dishes.length === 0) return null;

  return (
    <View style={styles.wrapper}>
      <View style={styles.headerPad}>
        <SectionHeader title={title} subtitle={subtitle} />
      </View>

      <FlatList
        data={dishes}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <PopularDishCard item={item} onPress={onDishPress} />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.md,
  },
  headerPad: {
    paddingHorizontal: layout.screenHorizontal,
  },
  listContent: {
    paddingHorizontal: layout.screenHorizontal,
    gap: spacing.md,
  },
});
