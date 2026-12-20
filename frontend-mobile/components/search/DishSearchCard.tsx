import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppButton, AppText } from '@/components/common';
import { FoodImage } from '@/components/food';
import { QuantitySelector } from '@/components/ordering/QuantitySelector';
import { FoodItem, RankedDishMatch } from '@/models';
import { useCartStore } from '@/stores';
import { colors, imageAspectRatios, radius, shadows, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface DishSearchCardProps {
  match: RankedDishMatch;
  query: string;
  onPressDish: (item: FoodItem) => void;
  onPressRestaurant: (restaurantId: string) => void;
  connected?: boolean;
}

export function DishSearchCard({
  match,
  query,
  onPressDish,
  onPressRestaurant,
  connected = false,
}: DishSearchCardProps) {
  const { item, restaurant } = match;
  const quantity = useCartStore(
    (s) => s.items.find((entry) => entry.foodItem.id === item.id)?.quantity ?? 0,
  );
  const addItem = useCartStore((s) => s.addItem);
  const incrementItem = useCartStore((s) => s.incrementItem);
  const decrementItem = useCartStore((s) => s.decrementItem);

  const dietaryColor =
    item.dietaryType === 'veg'
      ? colors.dietary.veg
      : item.dietaryType === 'egg'
        ? colors.dietary.egg
        : colors.dietary.nonVeg;

  const q = query.trim();
  const idx = q ? item.name.toLowerCase().indexOf(q.toLowerCase()) : -1;

  return (
    <View style={[styles.card, !item.isAvailable && styles.unavailableCard]}>
      <View style={styles.infoCol}>
        <AnimatedPressable
          onPress={() => onPressDish(item)}
          hapticFeedback
          accessibilityRole="button"
          accessibilityLabel={`${item.name}, ${formatINR(item.price)}`}
          style={styles.dishTapArea}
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
            {!item.isAvailable ? (
              <AppText variant="overline" color={colors.status.error}>
                UNAVAILABLE
              </AppText>
            ) : null}
          </View>

          {idx >= 0 ? (
            <AppText variant="title" numberOfLines={2}>
              {item.name.slice(0, idx)}
              <AppText variant="title" color={colors.brand.primary}>
                {item.name.slice(idx, idx + q.length)}
              </AppText>
              {item.name.slice(idx + q.length)}
            </AppText>
          ) : (
            <AppText variant="title" numberOfLines={2}>
              {item.name}
            </AppText>
          )}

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
          </View>
        </AnimatedPressable>

        <AnimatedPressable
          onPress={() => onPressRestaurant(item.restaurantId)}
          hitSlop={4}
        >
          <AppText variant="caption" color={colors.text.tertiary} numberOfLines={1}>
            By {restaurant?.name ?? item.restaurantName ?? (connected ? 'Campus restaurant' : 'Demo Kitchen')}
          </AppText>
        </AnimatedPressable>
      </View>

      <View style={styles.rightCol}>
        <AnimatedPressable onPress={() => onPressDish(item)}>
          <FoodImage
            uri={item.imageUrl}
            aspectRatio={imageAspectRatios.square}
            borderRadius={radius.md}
            style={styles.dishImage}
          />
        </AnimatedPressable>

        {!item.isAvailable ? (
          <View style={styles.soldOutBadge}>
            <AppText variant="overline" color={colors.text.tertiary}>
              {item.availabilityStatus === 'sold_out' ? 'SOLD OUT' : 'UNAVAILABLE'}
            </AppText>
          </View>
        ) : connected ? (
          <AppButton label="View menu" size="sm" variant="outline" onPress={() => onPressRestaurant(item.restaurantId)} />
        ) : item.customizationAvailable ? (
          <AppButton
            label="CUSTOMIZE"
            size="sm"
            variant="outline"
            onPress={() => onPressDish(item)}
          />
        ) : (
          <QuantitySelector
            quantity={quantity}
            minWidth={86}
            onAdd={() => addItem(item)}
            onIncrement={() => incrementItem(item.id)}
            onDecrement={() => decrementItem(item.id)}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: colors.background.primary,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: spacing.md,
    gap: spacing.md,
    ...shadows.sm,
  },
  unavailableCard: {
    opacity: 0.68,
  },
  infoCol: {
    flex: 1,
    gap: spacing.xs,
  },
  dishTapArea: {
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
    gap: spacing.xs,
  },
  slashed: {
    textDecorationLine: 'line-through',
  },
  rightCol: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  dishImage: {
    width: 92,
    height: 92,
  },
  soldOutBadge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.surface.muted,
  },
});
