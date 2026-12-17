import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { FoodImage } from '@/components/food/FoodImage';
import { QuantitySelector } from '@/components/ordering/QuantitySelector';
import { useAppTheme } from '@/hooks/useAppTheme';
import { FoodItem } from '@/models';
import { useCartStore } from '@/stores';
import { colors, getConcentricRadius, imageAspectRatios, radius, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface PopularDishCardProps {
  item: FoodItem;
  width?: number;
  onPress?: (item: FoodItem) => void;
}

export function PopularDishCard({
  item,
  width = 180,
  onPress,
}: PopularDishCardProps) {
  const { palette, getCardDepthStyle } = useAppTheme();
  const quantity = useCartStore(
    (s) => s.items.find((entry) => entry.foodItem.id === item.id)?.quantity ?? 0,
  );
  const addItem = useCartStore((s) => s.addItem);
  const incrementItem = useCartStore((s) => s.incrementItem);
  const decrementItem = useCartStore((s) => s.decrementItem);

  const dietaryColor =
    item.dietaryType === 'veg' ? colors.dietary.veg : colors.dietary.nonVeg;
  const innerRadius = getConcentricRadius(radius.lg, spacing.sm);

  return (
    <View
      style={[
        styles.card,
        getCardDepthStyle('card'),
        {
          width,
          backgroundColor: palette.surface.card,
          borderColor: palette.border.subtle,
        },
      ]}
    >
      <AnimatedPressable
        onPress={() => onPress?.(item)}
        hapticFeedback
        accessibilityRole="button"
        accessibilityLabel={`${item.name}, ${formatINR(item.price)}`}
      >
        <FoodImage
          uri={item.imageUrl}
          aspectRatio={imageAspectRatios.foodCard}
          borderRadius={innerRadius}
          accessibilityLabel={item.name}
        />

        <View style={styles.titleBlock}>
          <View style={styles.titleRow}>
            <View style={[styles.dietaryBox, { borderColor: dietaryColor }]}>
              <View style={[styles.dietaryDot, { backgroundColor: dietaryColor }]} />
            </View>
            <AppText
              variant="subtitle"
              color={palette.text.primary}
              numberOfLines={1}
              style={styles.title}
            >
              {item.name}
            </AppText>
          </View>

          {item.restaurantName ? (
            <AppText variant="caption" color={palette.text.tertiary} numberOfLines={1}>
              {item.restaurantName}
            </AppText>
          ) : null}
        </View>
      </AnimatedPressable>

      <View style={styles.footerRow}>
        <View style={styles.priceColumn}>
          <AppText variant="title" color={palette.text.primary}>
            {formatINR(item.price)}
          </AppText>
          {item.originalPrice ? (
            <AppText
              variant="caption"
              color={palette.text.muted}
              style={styles.slashedPrice}
            >
              {formatINR(item.originalPrice)}
            </AppText>
          ) : null}
        </View>

        <QuantitySelector
          quantity={quantity}
          minWidth={78}
          onAdd={() => addItem(item)}
          onIncrement={() => incrementItem(item.id)}
          onDecrement={() => decrementItem(item.id)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  titleBlock: {
    marginTop: spacing.sm,
    gap: spacing.xxs,
  },
  titleRow: {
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
  title: {
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginTop: spacing.xxs,
  },
  priceColumn: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
  },
  slashedPrice: {
    textDecorationLine: 'line-through',
  },
});
