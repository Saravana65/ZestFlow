import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { FoodImage, OfferBadge, RatingBadge } from '@/components/food';
import { useHaptics } from '@/hooks';
import { RankedRestaurantMatch, Restaurant } from '@/models';
import { useFavoritesStore } from '@/stores';
import { colors, iconSizes, imageAspectRatios, radius, shadows, spacing } from '@/theme';
import { formatEtaRange, formatINR } from '@/utils';

export interface RestaurantSearchCardProps {
  match: RankedRestaurantMatch;
  query: string;
  onPress: (restaurant: Restaurant) => void;
}

export function RestaurantSearchCard({
  match,
  query,
  onPress,
}: RestaurantSearchCardProps) {
  const { restaurant, matchingDishesPreview } = match;
  const haptics = useHaptics();
  const isFavorite = useFavoritesStore((s) =>
    s.favoriteRestaurantIds.includes(restaurant.id),
  );
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);
  const isClosed = restaurant.isAvailable === false || !restaurant.branch.isOpen;

  const q = query.trim();
  const idx = q ? restaurant.name.toLowerCase().indexOf(q.toLowerCase()) : -1;

  return (
    <View style={[styles.card, isClosed && styles.closedCard]}>
      <View style={styles.topRow}>
        <AnimatedPressable
          onPress={() => onPress(restaurant)}
          hapticFeedback
          accessibilityRole="button"
          accessibilityLabel={`${restaurant.name}, ${restaurant.rating} stars`}
          style={styles.mainTapArea}
        >
          <FoodImage
            uri={restaurant.imageUrl}
            aspectRatio={imageAspectRatios.square}
            borderRadius={radius.md}
            style={styles.thumb}
          />
        </AnimatedPressable>

        <View style={styles.infoCol}>
          <View style={styles.nameRow}>
            <AnimatedPressable
              onPress={() => onPress(restaurant)}
              hapticFeedback
              style={styles.nameTapArea}
            >
              {idx >= 0 ? (
                <AppText variant="title" numberOfLines={1} style={styles.nameText}>
                  {restaurant.name.slice(0, idx)}
                  <AppText variant="title" color={colors.brand.primary}>
                    {restaurant.name.slice(idx, idx + q.length)}
                  </AppText>
                  {restaurant.name.slice(idx + q.length)}
                </AppText>
              ) : (
                <AppText variant="title" numberOfLines={1} style={styles.nameText}>
                  {restaurant.name}
                </AppText>
              )}
            </AnimatedPressable>

            <AnimatedPressable
              testID={`search-fav-${restaurant.id}`}
              onPress={() => {
                haptics.selection();
                toggleFavorite(restaurant.id);
              }}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={
                isFavorite ? 'Remove from favourites' : 'Add to favourites'
              }
            >
              <Ionicons
                name={isFavorite ? 'heart' : 'heart-outline'}
                size={iconSizes.md}
                color={isFavorite ? colors.status.error : colors.text.tertiary}
              />
            </AnimatedPressable>
          </View>

          <View style={styles.metaRow}>
            <RatingBadge rating={restaurant.rating} compact />
            <AppText variant="captionBold" color={colors.text.secondary}>
              • {formatEtaRange(restaurant.etaMinutesMin, restaurant.etaMinutesMax)}
            </AppText>
            {isClosed ? (
              <AppText variant="overline" color={colors.status.error}>
                • CLOSED
              </AppText>
            ) : null}
          </View>

          <AppText variant="caption" color={colors.text.tertiary} numberOfLines={1}>
            {restaurant.cuisines.join(', ')} • {restaurant.locality ?? restaurant.branch.branchName}
          </AppText>

          {restaurant.offer ? (
            <OfferBadge label={restaurant.offer.badgeText} variant="inline" />
          ) : null}
        </View>
      </View>

      {matchingDishesPreview.length > 0 ? (
        <View style={styles.previewRow}>
          {matchingDishesPreview.map((dish) => (
            <View key={dish.id} style={styles.previewPill}>
              <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                {dish.name} • {formatINR(dish.price)}
              </AppText>
            </View>
          ))}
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
  closedCard: {
    opacity: 0.72,
  },
  topRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  mainTapArea: {
    flexShrink: 0,
  },
  thumb: {
    width: 84,
    height: 84,
  },
  infoCol: {
    flex: 1,
    gap: spacing.xs,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  nameTapArea: {
    flex: 1,
  },
  nameText: {
    flex: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  previewRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
  },
  previewPill: {
    backgroundColor: colors.surface.muted,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.sm,
  },
});
