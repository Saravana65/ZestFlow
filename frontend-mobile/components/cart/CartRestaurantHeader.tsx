import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { FoodImage } from '@/components/food';
import { Restaurant } from '@/models';
import { colors, iconSizes, imageAspectRatios, radius, shadows, spacing } from '@/theme';
import { formatEtaRange } from '@/utils';

export interface CartRestaurantHeaderProps {
  restaurant: Restaurant;
  onAddMoreItems: (restaurantId: string) => void;
}

export function CartRestaurantHeader({
  restaurant,
  onAddMoreItems,
}: CartRestaurantHeaderProps) {
  const isClosed = restaurant.isAvailable === false || !restaurant.branch.isOpen;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <FoodImage
          uri={restaurant.imageUrl}
          aspectRatio={imageAspectRatios.square}
          borderRadius={radius.md}
          style={styles.thumb}
        />

        <View style={styles.infoCol}>
          <AppText variant="title" numberOfLines={1}>
            {restaurant.name}
          </AppText>
          <AppText variant="caption" color={colors.text.tertiary} numberOfLines={1}>
            {restaurant.branch.branchName} •{' '}
            {formatEtaRange(restaurant.etaMinutesMin, restaurant.etaMinutesMax)} (Demo)
          </AppText>
        </View>

        <AnimatedPressable
          onPress={() => onAddMoreItems(restaurant.id)}
          hapticFeedback
          accessibilityRole="button"
          accessibilityLabel="Add more items from this restaurant"
          style={styles.addMoreBtn}
        >
          <Ionicons name="add" size={iconSizes.sm} color={colors.brand.primary} />
          <AppText variant="captionBold" color={colors.brand.primary}>
            Add More
          </AppText>
        </AnimatedPressable>
      </View>

      {isClosed ? (
        <View style={styles.closedNotice}>
          <Ionicons name="alert-circle-outline" size={iconSizes.sm} color={colors.status.error} />
          <AppText variant="caption" color={colors.status.error}>
            This restaurant is currently closed in the demonstration schedule.
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.background.primary,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: spacing.md,
    gap: spacing.sm,
    ...shadows.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  thumb: {
    width: 48,
    height: 48,
  },
  infoCol: {
    flex: 1,
    gap: spacing.xxs,
  },
  addMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    backgroundColor: colors.brand.primaryTint,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  closedNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.status.errorBg,
    padding: spacing.sm,
    borderRadius: radius.sm,
  },
});
