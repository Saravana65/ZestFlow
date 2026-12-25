import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import { CustomizedCartItem, DietaryType } from '@/models';
import { colors, radius, shadows, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface CheckoutOrderSummaryProps {
  restaurantName: string;
  items: CustomizedCartItem[];
  onEditCart: () => void;
  disabled?: boolean;
}

const DIETARY_COLORS: Record<DietaryType, string> = {
  veg: colors.dietary.veg,
  non_veg: colors.dietary.nonVeg,
  egg: colors.dietary.egg,
};

export function CheckoutOrderSummary({
  restaurantName,
  items,
  onEditCart,
  disabled = false,
}: CheckoutOrderSummaryProps) {
  const [expanded, setExpanded] = useState(true);
  const { light, selection } = useHaptics();

  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <View style={styles.card} testID="checkout-order-summary">
      <View style={styles.headerRow}>
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel="Toggle order items"
          onPress={() => {
            selection();
            setExpanded((prev) => !prev);
          }}
          style={styles.toggleRow}
          testID="checkout-summary-toggle"
        >
          <View style={styles.titleBlock}>
            <AppText variant="subtitle" numberOfLines={1}>
              Order Summary ({totalCount} {totalCount === 1 ? 'item' : 'items'})
            </AppText>
            <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
              {restaurantName}
            </AppText>
          </View>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.text.secondary}
          />
        </AnimatedPressable>

        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel="Edit cart"
          disabled={disabled}
          onPress={() => {
            if (disabled) return;
            light();
            onEditCart();
          }}
          style={styles.editButton}
          testID="checkout-edit-cart-button"
        >
          <AppText variant="captionBold" color={colors.brand.primary}>
            EDIT CART
          </AppText>
        </AnimatedPressable>
      </View>

      {expanded ? (
        <View style={styles.itemsList}>
          {items.map((item) => {
            const dietaryColor = DIETARY_COLORS[item.foodItem.dietaryType];
            const selectionText = item.selections
              .flatMap((sel) => sel.optionNames)
              .join(', ');

            return (
              <View key={item.id} style={styles.itemRow} testID={`checkout-item-${item.id}`}>
                <View style={[styles.dietaryBox, { borderColor: dietaryColor }]}>
                  <View style={[styles.dietaryDot, { backgroundColor: dietaryColor }]} />
                </View>

                <View style={styles.itemInfo}>
                  <AppText variant="bodyMedium" numberOfLines={2}>
                    {item.quantity} × {item.foodItem.name}
                  </AppText>
                  {selectionText ? (
                    <AppText variant="caption" color={colors.text.tertiary} numberOfLines={2}>
                      {selectionText}
                    </AppText>
                  ) : null}
                  {item.specialInstructions ? (
                    <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                      Note: {item.specialInstructions}
                    </AppText>
                  ) : null}
                </View>

                <AppText variant="bodyMedium">{formatINR(item.lineTotal)}</AppText>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    gap: spacing.md,
    ...shadows.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  toggleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  editButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    backgroundColor: colors.brand.primaryTint,
  },
  itemsList: {
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  dietaryBox: {
    width: 14,
    height: 14,
    borderRadius: 3,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 3,
  },
  dietaryDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  itemInfo: {
    flex: 1,
    gap: 2,
  },
});
