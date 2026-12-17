import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { CustomizationSummary } from '@/components/ordering/CustomizationSummary';
import { QuantitySelector } from '@/components/ordering/QuantitySelector';
import { CustomizedCartItem } from '@/models';
import { colors, iconSizes, radius, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface CartItemCardProps {
  line: CustomizedCartItem;
  onIncrement: (lineId: string) => void;
  onDecrement: (lineId: string) => void;
  onRemove: (lineId: string) => void;
  onEditCustomization?: (line: CustomizedCartItem) => void;
}

export function CartItemCard({
  line,
  onIncrement,
  onDecrement,
  onRemove,
  onEditCustomization,
}: CartItemCardProps) {
  const { foodItem } = line;
  const dietaryColor =
    foodItem.dietaryType === 'veg'
      ? colors.dietary.veg
      : foodItem.dietaryType === 'egg'
        ? colors.dietary.egg
        : colors.dietary.nonVeg;

  const isCustomizable = Boolean(foodItem.customizationAvailable);

  return (
    <View style={[styles.card, !foodItem.isAvailable && styles.unavailable]}>
      <View style={styles.leftCol}>
        <View style={styles.titleRow}>
          <View style={[styles.dietaryBox, { borderColor: dietaryColor }]}>
            <View style={[styles.dietaryDot, { backgroundColor: dietaryColor }]} />
          </View>
          <AppText variant="subtitle" numberOfLines={2} style={styles.name}>
            {foodItem.name}
          </AppText>
        </View>

        <CustomizationSummary selections={line.selections} />

        {line.customizationAdjustment > 0 ? (
          <AppText variant="caption" color={colors.text.tertiary}>
            Base {formatINR(line.baseUnitPrice)} + Add-ons{' '}
            {formatINR(line.customizationAdjustment)}
          </AppText>
        ) : null}

        {!foodItem.isAvailable ? (
          <AppText variant="captionBold" color={colors.status.error}>
            Currently unavailable
          </AppText>
        ) : null}

        <View style={styles.actionLinks}>
          {isCustomizable && onEditCustomization ? (
            <AnimatedPressable
              onPress={() => onEditCustomization(line)}
              hapticFeedback
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Edit customization for ${foodItem.name}`}
              style={styles.editLink}
            >
              <AppText variant="captionBold" color={colors.brand.primary}>
                Edit
              </AppText>
              <Ionicons name="chevron-down" size={iconSizes.xs} color={colors.brand.primary} />
            </AnimatedPressable>
          ) : null}

          <AnimatedPressable
            onPress={() => onRemove(line.id)}
            hapticFeedback
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${foodItem.name} from cart`}
          >
            <AppText variant="caption" color={colors.text.tertiary}>
              Remove
            </AppText>
          </AnimatedPressable>
        </View>
      </View>

      <View style={styles.rightCol}>
        <QuantitySelector
          quantity={line.quantity}
          minWidth={88}
          onAdd={() => onIncrement(line.id)}
          onIncrement={() => onIncrement(line.id)}
          onDecrement={() => onDecrement(line.id)}
        />
        <AppText variant="subtitle" align="right">
          {formatINR(line.lineTotal)}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
    gap: spacing.md,
  },
  unavailable: {
    opacity: 0.65,
  },
  leftCol: {
    flex: 1,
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
  name: {
    flex: 1,
  },
  actionLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  editLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
  },
  rightCol: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
});
