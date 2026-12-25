import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText, SectionHeader } from '@/components/common';
import { FoodItem, StudentMealCollection } from '@/models';
import { getEligibleStudentDishes } from '@/services';
import { colors, iconSizes, layout, radius, shadows, spacing } from '@/theme';

export interface StudentMealCollectionProps {
  collections: StudentMealCollection[];
  dishes: FoodItem[];
  onSelectCollection: (collection: StudentMealCollection) => void;
}

export function StudentMealCollectionSection({
  collections,
  dishes,
  onSelectCollection,
}: StudentMealCollectionProps) {
  return (
    <View style={styles.wrapper}>
      <View style={styles.headerPad}>
        <SectionHeader
          title="Student Meal Collections"
          subtitle="Filtered strictly by demonstration prices"
        />
      </View>

      <FlatList
        data={collections}
        horizontal
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => {
          const eligibleCount = getEligibleStudentDishes(dishes, item).length;
          return (
            <AnimatedPressable
              onPress={() => onSelectCollection(item)}
              hapticFeedback
              accessibilityRole="button"
              accessibilityLabel={`${item.title}, ${eligibleCount} demo dishes`}
              style={styles.card}
            >
              <View style={styles.iconRow}>
                <View style={styles.iconCircle}>
                  <Ionicons
                    name={item.iconName as keyof typeof Ionicons.glyphMap}
                    size={iconSizes.md}
                    color={colors.brand.primary}
                  />
                </View>
                <View style={styles.badge}>
                  <AppText variant="overline" color={colors.brand.primary}>
                    {item.badgeLabel}
                  </AppText>
                </View>
              </View>

              <AppText variant="subtitle" numberOfLines={1}>
                {item.title}
              </AppText>
              <AppText variant="caption" color={colors.text.tertiary} numberOfLines={1}>
                {item.subtitle} • {eligibleCount} items
              </AppText>
            </AnimatedPressable>
          );
        }}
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
  card: {
    width: 190,
    backgroundColor: colors.background.primary,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: spacing.md,
    gap: spacing.xs,
    ...shadows.sm,
  },
  iconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xxs,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.brand.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    backgroundColor: colors.brand.primaryTint,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.xs,
  },
});
