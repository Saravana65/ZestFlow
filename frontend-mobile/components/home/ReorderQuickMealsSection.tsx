import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppButton, AppText } from '@/components/common';
import { AnimatedSegmentedControl, MaskedEdgeContainer } from '@/components/motion';
import { useAppTheme } from '@/hooks';
import { Restaurant } from '@/models';
import { useOrderStore } from '@/stores';
import { iconSizes, layout, radius, spacing } from '@/theme';
import { formatEtaRange, formatINR } from '@/utils';

export interface ReorderQuickMealsSectionProps {
  quickRestaurants: Restaurant[];
  onRestaurantPress: (restaurant: Restaurant) => void;
}

export function ReorderQuickMealsSection({
  quickRestaurants,
  onRestaurantPress,
}: ReorderQuickMealsSectionProps) {
  const { palette, getCardDepthStyle } = useAppTheme();
  const orders = useOrderStore((s) => s.orders);
  const [mode, setMode] = useState<'reorder' | 'quick_meals'>('quick_meals');

  const recentOrders = useMemo(() => orders.slice(0, 6), [orders]);
  const fastMeals = useMemo(
    () => quickRestaurants.filter((r) => r.etaMinutesMax <= 25).slice(0, 8),
    [quickRestaurants],
  );

  return (
    <View style={styles.wrapper} testID="reorder-quick-meals-section">
      <View style={styles.controlPad}>
        <AnimatedSegmentedControl
          options={[
            { key: 'reorder', label: 'REORDER' },
            { key: 'quick_meals', label: 'QUICK MEALS' },
          ]}
          selectedKey={mode}
          onSelect={(next) => setMode(next as 'reorder' | 'quick_meals')}
          testIDPrefix="home-quick-seg"
        />
      </View>

      {mode === 'reorder' ? (
        recentOrders.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              getCardDepthStyle('card'),
              {
                backgroundColor: palette.surface.card,
                borderColor: palette.border.subtle,
              },
            ]}
            testID="reorder-empty-state"
          >
            <Ionicons name="receipt-outline" size={iconSizes.lg} color={palette.brand.primary} />
            <AppText variant="subtitle" color={palette.text.primary}>
              No local orders yet
            </AppText>
            <AppText variant="caption" color={palette.text.tertiary} align="center">
              Once you place a demo order, your recent meals will appear here for one-tap reordering.
            </AppText>
            <AppButton
              label="Explore Quick Meals"
              size="sm"
              onPress={() => setMode('quick_meals')}
            />
          </View>
        ) : (
          <MaskedEdgeContainer fadeWidth={18}>
            <FlatList
              data={recentOrders}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(o) => o.id}
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => (
                <AnimatedPressable
                  onPress={() => router.push(`/restaurant/${item.restaurantId}`)}
                  hapticFeedback
                  style={[
                    styles.quickCard,
                    getCardDepthStyle('card'),
                    {
                      backgroundColor: palette.surface.card,
                      borderColor: palette.border.subtle,
                    },
                  ]}
                >
                  <AppText variant="captionBold" color={palette.brand.primary} numberOfLines={1}>
                    {item.restaurantName}
                  </AppText>
                  <AppText variant="caption" color={palette.text.secondary} numberOfLines={2}>
                    {item.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                  </AppText>
                  <AppText variant="captionBold" color={palette.text.primary}>
                    {formatINR(item.bill.totalPayable)} • Reorder
                  </AppText>
                </AnimatedPressable>
              )}
            />
          </MaskedEdgeContainer>
        )
      ) : (
        <MaskedEdgeContainer fadeWidth={18}>
          <FlatList
            data={fastMeals}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(r) => `qm-${r.id}`}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => (
              <AnimatedPressable
                onPress={() => onRestaurantPress(item)}
                hapticFeedback
                style={[
                  styles.quickCard,
                  getCardDepthStyle('card'),
                  {
                    backgroundColor: palette.surface.card,
                    borderColor: palette.border.subtle,
                  },
                ]}
              >
                <View style={styles.etaBadge}>
                  <Ionicons name="flash" size={12} color={palette.brand.primary} />
                  <AppText variant="overline" color={palette.brand.primary}>
                    {formatEtaRange(item.etaMinutesMin, item.etaMinutesMax)}
                  </AppText>
                </View>
                <AppText variant="subtitle" color={palette.text.primary} numberOfLines={1}>
                  {item.name}
                </AppText>
                <AppText variant="caption" color={palette.text.tertiary} numberOfLines={1}>
                  {item.cuisines.slice(0, 2).join(', ')}
                </AppText>
              </AnimatedPressable>
            )}
          />
        </MaskedEdgeContainer>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm,
  },
  controlPad: {
    paddingHorizontal: layout.screenHorizontal,
  },
  listContent: {
    paddingHorizontal: layout.screenHorizontal,
    gap: spacing.sm,
  },
  quickCard: {
    width: 190,
    padding: spacing.md,
    borderRadius: radius.lg,
    gap: spacing.xxs,
  },
  etaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  emptyCard: {
    marginHorizontal: layout.screenHorizontal,
    padding: spacing.md,
    borderRadius: radius.lg,
    alignItems: 'center',
    gap: spacing.xs,
  },
});
