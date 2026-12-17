import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton, AppText } from '@/components/common';
import { FoodImage } from '@/components/food/FoodImage';
import { AnimatedAddButton } from '@/components/ordering/AnimatedAddButton';
import { FoodItem, Restaurant } from '@/models';
import { colors, iconSizes, imageAspectRatios, radius, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface DishDetailsProps {
  item: FoodItem;
  restaurant?: Restaurant;
  onVisitRestaurant?: (restaurantId: string) => void;
  onCustomizePress?: (item: FoodItem) => void;
  onRestaurantConflict?: (item: FoodItem, existingRestaurantId: string) => void;
}

export function DishDetails({
  item,
  restaurant,
  onVisitRestaurant,
  onCustomizePress,
  onRestaurantConflict,
}: DishDetailsProps) {
  const dietaryColor =
    item.dietaryType === 'veg'
      ? colors.dietary.veg
      : item.dietaryType === 'egg'
        ? colors.dietary.egg
        : colors.dietary.nonVeg;

  const dietaryLabel =
    item.dietaryType === 'veg'
      ? 'Vegetarian'
      : item.dietaryType === 'egg'
        ? 'Contains Egg'
        : 'Non-Vegetarian';

  const restaurantClosed =
    restaurant ? restaurant.isAvailable === false || !restaurant.branch.isOpen : false;

  return (
    <View style={styles.container}>
      <FoodImage
        uri={item.imageUrl}
        aspectRatio={imageAspectRatios.restaurantHero}
        borderRadius={radius.xl}
        accessibilityLabel={item.name}
      />

      <View style={styles.badgeRow}>
        <View style={[styles.dietaryBox, { borderColor: dietaryColor }]}>
          <View style={[styles.dietaryDot, { backgroundColor: dietaryColor }]} />
        </View>
        <AppText variant="captionBold" color={dietaryColor}>
          {dietaryLabel}
        </AppText>
        {item.isBestseller ? (
          <View style={styles.bestsellerPill}>
            <AppText variant="overline" color={colors.brand.gold}>
              BESTSELLER
            </AppText>
          </View>
        ) : null}
      </View>

      <AppText variant="h1">{item.name}</AppText>

      <View style={styles.priceRow}>
        <AppText variant="h2">{formatINR(item.price)}</AppText>
        {item.originalPrice ? (
          <AppText
            variant="subtitle"
            color={colors.text.muted}
            style={styles.slashed}
          >
            {formatINR(item.originalPrice)}
          </AppText>
        ) : null}
        {item.servingSize ? (
          <AppText variant="caption" color={colors.text.tertiary}>
            • {item.servingSize}
          </AppText>
        ) : null}
      </View>

      <AppText variant="body" color={colors.text.secondary}>
        {item.description}
      </AppText>

      {restaurant ? (
        <View style={styles.restaurantBox}>
          <View style={styles.restText}>
            <AppText variant="subtitle">{restaurant.name}</AppText>
            <AppText variant="caption" color={colors.text.tertiary}>
              {restaurant.branch.branchName} • Prep ~{item.preparationMinutes} mins (demo)
            </AppText>
          </View>
          {onVisitRestaurant ? (
            <AppButton
              label="View Menu"
              size="sm"
              variant="outline"
              onPress={() => onVisitRestaurant(restaurant.id)}
            />
          ) : null}
        </View>
      ) : null}

      {item.customizationAvailable ? (
        <View style={styles.customNotice}>
          <Ionicons name="options-outline" size={iconSizes.sm} color={colors.brand.primary} />
          <AppText variant="caption" color={colors.text.secondary} style={styles.noticeText}>
            Full customization options and add-on groups will be introduced in Phase 8. You
            can add the standard demo preparation below.
          </AppText>
        </View>
      ) : null}

      <View style={styles.footerRow}>
        <AppText variant="caption" color={colors.text.tertiary}>
          {item.isAvailable && !restaurantClosed
            ? 'Available for demonstration cart'
            : 'Currently unavailable'}
        </AppText>
        <AnimatedAddButton
          item={item}
          restaurantClosed={restaurantClosed}
          onCustomizePress={onCustomizePress}
          onRestaurantConflict={onRestaurantConflict}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dietaryBox: {
    width: 16,
    height: 16,
    borderWidth: 1.5,
    borderRadius: radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dietaryDot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
  },
  bestsellerPill: {
    backgroundColor: colors.brand.goldTint,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.xs,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
  },
  slashed: {
    textDecorationLine: 'line-through',
  },
  restaurantBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface.muted,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  restText: {
    flex: 1,
    gap: spacing.xxs,
  },
  customNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.brand.primaryTint,
  },
  noticeText: {
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
  },
});
