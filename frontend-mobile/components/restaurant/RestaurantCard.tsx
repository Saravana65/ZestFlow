import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { FoodImage, OfferBadge, RatingBadge } from '@/components/food';
import { AnimatedFavouriteButton } from '@/components/motion/AnimatedFavouriteButton';
import { useAppTheme, useHaptics } from '@/hooks';
import { Restaurant } from '@/models';
import {
  getDeliveryBenefitInfo,
  getRestaurantStartingPrice,
} from '@/services/restaurantPricingHelper';
import { useFavoritesStore } from '@/stores';
import { colors, getConcentricRadius, iconSizes, imageAspectRatios, radius, spacing } from '@/theme';
import { formatDistanceKm, formatEtaRange, formatINR } from '@/utils';

import { DeliveryBenefitBadge } from './DeliveryBenefitBadge';

export interface RestaurantCardProps {
  restaurant: Restaurant;
  onPress?: (restaurant: Restaurant) => void;
  width?: number;
  showFavoriteButton?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function RestaurantCard({
  restaurant,
  onPress,
  width,
  showFavoriteButton = true,
  style,
}: RestaurantCardProps) {
  const haptics = useHaptics();
  const { palette, getCardDepthStyle } = useAppTheme();
  const isFavorite = useFavoritesStore((s) =>
    s.favoriteRestaurantIds.includes(restaurant.id),
  );
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);

  const connected = restaurant.connectedPresentation;
  const etaLabel = connected ? `Prep ~${Math.round(connected.prepMinutes)} mins` : formatEtaRange(restaurant.etaMinutesMin, restaurant.etaMinutesMax);
  const ratingLabel = connected && connected.rating === null ? "No recent rating" : `rated ${connected?.rating ?? restaurant.rating}`;
  const distanceLabel = formatDistanceKm(restaurant.distanceKm);
  const isClosed = restaurant.isAvailable === false || !restaurant.branch.isOpen;
  const innerImageRadius = getConcentricRadius(radius.lg, 4);
  const benefit = !isClosed ? getDeliveryBenefitInfo(restaurant) : null;
  const startingPrice = connected ? connected.startingPrice : getRestaurantStartingPrice(restaurant.id);

  return (
    <View
      style={[
        styles.card,
        getCardDepthStyle('card'),
        {
          backgroundColor: palette.surface.card,
          borderColor: palette.border.subtle,
        },
        width ? { width } : undefined,
        isClosed ? { opacity: 0.72 } : undefined,
        style,
      ]}
    >
      <AnimatedPressable
        onPress={() => onPress?.(restaurant)}
        hapticFeedback
        accessibilityRole="button"
        accessibilityLabel={`${restaurant.name}, ${ratingLabel}, ${etaLabel}${isClosed ? ', currently closed' : ''}`}
      >
        <View style={styles.imagePad}>
          <FoodImage
            uri={restaurant.imageUrl}
            aspectRatio={imageAspectRatios.restaurantCard}
            borderRadius={innerImageRadius}
            showBottomScrim
            accessibilityLabel={restaurant.name}
          >
            <View style={styles.imageTopRow}>
              {isClosed ? (
                <View style={styles.campusPoolPill}>
                  <AppText variant="overline" color={colors.text.inverse}>
                    CLOSED (DEMO)
                  </AppText>
                </View>
              ) : benefit ? (
                <DeliveryBenefitBadge benefit={benefit} />
              ) : (
                <View />
              )}
              <View style={styles.heartSpacer} />
            </View>

            <View style={styles.imageFooter}>
              <View style={styles.offerLeftCol}>
                {restaurant.offer ? (
                  <OfferBadge label={restaurant.offer.badgeText} variant="overlay" />
                ) : null}
                {startingPrice !== null ? (
                  <View style={styles.startingPricePill}>
                    <AppText variant="overline" color={colors.text.inverse}>
                      ITEMS AT {formatINR(startingPrice)}
                    </AppText>
                  </View>
                ) : null}
              </View>
              {restaurant.isPromoted ? (
                <View style={styles.adPill}>
                  <AppText variant="overline" color={colors.text.inverse}>
                    PROMOTED
                  </AppText>
                </View>
              ) : null}
            </View>
          </FoodImage>
        </View>

        <View style={styles.body}>
          <View style={styles.titleRow}>
            <AppText variant="title" color={palette.text.primary} numberOfLines={1} style={styles.title}>
              {restaurant.name}
            </AppText>
            {restaurant.isVegOnly ? (
              <View style={[styles.vegPill, { backgroundColor: palette.surface.successTint }]}>
                <AppText variant="badge" color={colors.dietary.veg}>
                  PURE VEG
                </AppText>
              </View>
            ) : null}
          </View>

          <View style={styles.metaRow}>
            {connected && connected.rating === null ? (
              <AppText variant="caption" color={palette.text.tertiary}>No recent rating</AppText>
            ) : (
              <RatingBadge
                rating={connected?.rating ?? restaurant.rating}
                countLabel={restaurant.ratingCountLabel}
                compact
              />
            )}
            <AppText variant="captionBold" color={palette.text.primary}>
              • {etaLabel}
            </AppText>
            {restaurant.hasLivePulseDemo ? (
              <View style={styles.pulseDotWrap}>
                <View style={styles.pulseDot} />
                <AppText variant="overline" color={palette.status.success}>
                  RECENT PULSE
                </AppText>
              </View>
            ) : null}
          </View>

          <AppText variant="bodySmall" color={palette.text.tertiary} numberOfLines={1}>
            {restaurant.cuisines.join(', ')}
          </AppText>

          <View style={styles.bottomRow}>
            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={iconSizes.xs} color={palette.text.tertiary} />
              <AppText variant="caption" color={palette.text.tertiary} numberOfLines={1}>
                {connected ? restaurant.branch.locality ?? restaurant.branch.branchName : `${restaurant.branch.branchName} • ${distanceLabel}`}
              </AppText>
            </View>
            <AppText variant="caption" color={palette.text.tertiary}>
              {connected ? (connected.availableMenuCount === null ? "View menu" : `${connected.availableMenuCount} items`) : `${formatINR(restaurant.costForTwo)} for two`}
            </AppText>
          </View>
        </View>
      </AnimatedPressable>

      {showFavoriteButton ? (
        <View style={styles.heartButton}>
          <AnimatedFavouriteButton
            testID={`favorite-${restaurant.id}`}
            isFavorite={isFavorite}
            onToggle={() => {
              haptics.selection();
              toggleFavorite(restaurant.id);
            }}
            accessibilityLabel={
              isFavorite
                ? `Remove ${restaurant.name} from favourites`
                : `Add ${restaurant.name} to favourites`
            }
            size={iconSizes.md}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border.subtle,
    position: 'relative',
  },
  imagePad: {
    padding: 4,
    paddingBottom: 0,
  },
  imageTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.sm,
  },
  heartSpacer: {
    width: 34,
    height: 34,
  },
  campusPoolPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    backgroundColor: 'rgba(22, 25, 30, 0.72)',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.pill,
  },
  heartButton: {
    position: 'absolute',
    top: spacing.sm + 4,
    right: spacing.sm + 4,
    zIndex: 4,
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(22, 25, 30, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageFooter: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    padding: spacing.sm,
    gap: spacing.xs,
  },
  offerLeftCol: {
    gap: 3,
    alignItems: 'flex-start',
  },
  startingPricePill: {
    backgroundColor: 'rgba(22, 25, 30, 0.78)',
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  adPill: {
    backgroundColor: colors.surface.overlay,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.xs,
  },
  body: {
    padding: spacing.md,
    gap: spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  title: {
    flex: 1,
  },
  vegPill: {
    backgroundColor: colors.status.successBg,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  pulseDotWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.status.success,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.xxs,
  },
  locationRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
  },
});
