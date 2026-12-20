import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { FoodImage } from '@/components/food';
import { AnimatedAddButton } from '@/components/ordering/AnimatedAddButton';
import { FoodItem } from '@/models';
import { colors, imageAspectRatios, radius, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface MenuItemCardProps {
  item: FoodItem;
  restaurantClosed?: boolean;
  onPressDish: (item: FoodItem) => void;
  controlledQuantity?: { quantity: number; onChange: (quantity: number) => void };
  onRestaurantConflict?: (item: FoodItem, existingRestaurantId: string) => void;
}

export const MenuItemCard = React.memo(function MenuItemCard({
  item,
  restaurantClosed = false,
  onPressDish,
  onRestaurantConflict,
  controlledQuantity,
}: MenuItemCardProps) {
  const [expanded, setExpanded] = useState(false);

  const dietaryColor =
    item.dietaryType === 'veg'
      ? colors.dietary.veg
      : item.dietaryType === 'egg'
        ? colors.dietary.egg
        : colors.dietary.nonVeg;

  const isLongDesc = item.description.length > 72;

  return (
    <View style={[styles.card, !item.isAvailable && styles.unavailable]}>
      <View style={styles.infoCol}>
        <AnimatedPressable
          onPress={() => onPressDish(item)}
          accessibilityRole="button"
          accessibilityLabel={`${item.name}, ${formatINR(item.price)}`}
        >
          <View style={styles.badgeRow}>
            <View style={[styles.dietaryBox, { borderColor: dietaryColor }]}>
              <View style={[styles.dietaryDot, { backgroundColor: dietaryColor }]} />
            </View>
            {item.isBestseller ? (
              <AppText variant="overline" color={colors.brand.gold}>
                BESTSELLER
              </AppText>
            ) : null}
          </View>

          <AppText variant="title" numberOfLines={2}>
            {item.name}
          </AppText>

          <View style={styles.priceRow}>
            <AppText variant="subtitle">{formatINR(item.price)}</AppText>
            {item.originalPrice ? (
              <AppText
                variant="caption"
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
        </AnimatedPressable>

        <View style={styles.descWrap}>
          <AppText
            variant="caption"
            color={colors.text.tertiary}
            numberOfLines={expanded ? undefined : 2}
          >
            {item.description}
          </AppText>
          {isLongDesc ? (
            <AnimatedPressable
              onPress={() => setExpanded((prev) => !prev)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={expanded ? 'Read less description' : 'Read more description'}
            >
              <AppText variant="captionBold" color={colors.text.secondary}>
                {expanded ? 'Read less' : 'Read more'}
              </AppText>
            </AnimatedPressable>
          ) : null}
        </View>
      </View>

      <View style={styles.rightCol}>
        <AnimatedPressable onPress={() => onPressDish(item)}>
          <FoodImage
            uri={item.imageUrl}
            aspectRatio={imageAspectRatios.square}
            borderRadius={radius.lg}
            accessibilityLabel={item.name}
            style={styles.image}
          />
        </AnimatedPressable>

        <View style={styles.addBtnOverlap}>
          <AnimatedAddButton
            item={item}
            controlled={controlledQuantity}
            restaurantClosed={restaurantClosed}
            onCustomizePress={onPressDish}
            onRestaurantConflict={onRestaurantConflict}
          />
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: colors.background.primary,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
    gap: spacing.md,
  },
  unavailable: {
    opacity: 0.65,
  },
  infoCol: {
    flex: 1,
    gap: spacing.xs,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dietaryBox: {
    width: 14,
    height: 14,
    borderWidth: 1.5,
    borderRadius: radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dietaryDot: {
    width: 6,
    height: 6,
    borderRadius: radius.pill,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  slashed: {
    textDecorationLine: 'line-through',
  },
  descWrap: {
    gap: spacing.xxs,
  },
  rightCol: {
    alignItems: 'center',
    width: 112,
  },
  image: {
    width: 112,
    height: 112,
  },
  addBtnOverlap: {
    marginTop: -18,
  },
});
