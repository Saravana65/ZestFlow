import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { RestaurantCollection } from '@/models';
import { colors, iconSizes, radius, shadows, spacing } from '@/theme';

export interface FoodCollectionCardProps {
  collection: RestaurantCollection;
  restaurantCount: number;
  onPress: (collection: RestaurantCollection) => void;
}

export function FoodCollectionCard({
  collection,
  restaurantCount,
  onPress,
}: FoodCollectionCardProps) {
  return (
    <AnimatedPressable
      onPress={() => onPress(collection)}
      hapticFeedback
      accessibilityRole="button"
      accessibilityLabel={`${collection.title}, ${restaurantCount} restaurants`}
      style={styles.card}
    >
      <View style={styles.topRow}>
        {collection.badgeText ? (
          <View style={styles.badge}>
            <AppText variant="overline" color={colors.brand.primary}>
              {collection.badgeText}
            </AppText>
          </View>
        ) : (
          <View />
        )}
        <Ionicons name="arrow-forward-circle" size={iconSizes.md} color={colors.brand.primary} />
      </View>

      <AppText variant="title" numberOfLines={1}>
        {collection.title}
      </AppText>
      <AppText variant="caption" color={colors.text.secondary} numberOfLines={2}>
        {collection.subtitle}
      </AppText>
      <AppText variant="captionBold" color={colors.text.tertiary}>
        {restaurantCount} demo {restaurantCount === 1 ? 'kitchen' : 'kitchens'}
      </AppText>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 210,
    backgroundColor: colors.background.primary,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: spacing.md,
    gap: spacing.xs,
    ...shadows.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    backgroundColor: colors.brand.primaryTint,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.xs,
  },
});
