import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useEffectiveReducedMotion } from '@/animations/hooks';

import { AppText } from '@/components/common/AppText';
import { FoodImage } from '@/components/food/FoodImage';
import { useAppTheme } from '@/hooks/useAppTheme';
import { Restaurant } from '@/models';
import { colors, radius } from '@/theme';
import { webShadows, webTransition } from './WebTokens';

interface WebRestaurantCardProps {
  restaurant: Restaurant;
  isFavorite?: boolean;
  onPress: () => void;
  onToggleFavorite?: () => void;
}

export function WebRestaurantCard({
  restaurant,
  isFavorite = false,
  onPress,
  onToggleFavorite,
}: WebRestaurantCardProps) {
  const { palette } = useAppTheme();
  const [hovered, setHovered] = useState(false);
  const reduceMotion = useEffectiveReducedMotion();

  const ratingColor =
    restaurant.rating >= 4.2
      ? colors.status.success
      : restaurant.rating >= 3.6
        ? '#489F46'
        : colors.status.warning;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: palette.surface.card,
          borderColor: hovered ? palette.border.default : palette.border.subtle,
        },
        !reduceMotion && webTransition('transform, box-shadow, border-color', 180),
        hovered ? [!reduceMotion && styles.cardHovered, webShadows.cardHover] : webShadows.card,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${restaurant.name}, rated ${restaurant.rating.toFixed(1)}, ${restaurant.etaMinutesMin}-${restaurant.etaMinutesMax} mins`}
        onPress={onPress}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
      >
        <View style={styles.imageContainer}>
          <View
            style={[
              styles.imageZoomWrap,
              !reduceMotion && webTransition('transform', 240),
              hovered && !reduceMotion && styles.imageZoomed,
            ]}
          >
            <FoodImage
              uri={restaurant.imageUrl}
              aspectRatio={16 / 10}
              borderRadius={radius.lg}
              showBottomScrim
              accessibilityLabel={restaurant.name}
            />
          </View>

          {/* Top-left Campus Pool / Veg pill */}
          <View style={styles.topLeftBadges}>
            {restaurant.branch.supportsCampusPool ? (
              <View style={styles.poolBadge}>
                <Ionicons name="people" size={11} color={colors.text.inverse} />
                <AppText variant="badge" color={colors.text.inverse} style={styles.badgeText}>
                  POOL READY
                </AppText>
              </View>
            ) : null}
            {restaurant.isVegOnly ? (
              <View style={styles.vegBadge}>
                <AppText variant="badge" color={colors.text.inverse} style={styles.badgeText}>
                  PURE VEG
                </AppText>
              </View>
            ) : null}
          </View>

          {/* Bottom Offer Scrim Overlay (Swiggy-style) */}
          {restaurant.offer?.badgeText ? (
            <View style={styles.offerOverlay} pointerEvents="none">
              <AppText
                variant="h3"
                color={colors.text.inverse}
                numberOfLines={1}
                style={styles.offerText}
              >
                {restaurant.offer.badgeText}
              </AppText>
            </View>
          ) : null}
        </View>

        <View style={styles.body}>
          <AppText
            variant="body"
            color={palette.text.primary}
            numberOfLines={1}
            style={styles.title}
          >
            {restaurant.name}
          </AppText>

          <View style={styles.metaRow}>
            <View style={[styles.starCircle, { backgroundColor: ratingColor }]}>
              <Ionicons name="star" size={11} color={colors.text.inverse} />
            </View>
            <AppText variant="captionBold" color={palette.text.primary} style={styles.ratingText}>
              {restaurant.rating.toFixed(1)}
            </AppText>
            <AppText variant="captionBold" color={palette.text.primary} style={styles.dot}>
              •
            </AppText>
            <AppText variant="captionBold" color={palette.text.primary} style={styles.etaText}>
              {restaurant.etaMinutesMin}–{restaurant.etaMinutesMax} mins
            </AppText>
            <AppText variant="caption" color={palette.text.tertiary} style={styles.costText}>
              • ₹{restaurant.costForTwo} for two
            </AppText>
          </View>

          <AppText
            variant="bodySmall"
            color={palette.text.secondary}
            numberOfLines={1}
            style={styles.cuisines}
          >
            {restaurant.cuisines.join(', ')}
          </AppText>

          <AppText
            variant="caption"
            color={palette.text.tertiary}
            numberOfLines={1}
          >
            {restaurant.locality ?? restaurant.branch.branchName}
          </AppText>
        </View>
      </Pressable>
        {/* Top-right Favourite button */}
        {onToggleFavorite ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isFavorite ? 'Remove from favourites' : 'Save to favourites'}
            onPress={onToggleFavorite}
            style={styles.favButton}
          >
            <Ionicons
              name={isFavorite ? 'heart' : 'heart-outline'}
              size={18}
              color={isFavorite ? colors.status.error : colors.text.inverse}
            />
          </Pressable>
        ) : null}

    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'relative',
    borderRadius: radius.xl,
    borderWidth: 1,
    overflow: 'hidden',
    padding: 10,
  },
  cardHovered: {
    transform: [{ translateY: -4 }],
  },
  imageContainer: {
    position: 'relative',
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  imageZoomWrap: {
    width: '100%',
  },
  imageZoomed: {
    transform: [{ scale: 1.03 }],
  },
  topLeftBadges: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    gap: 6,
  },
  poolBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(22, 25, 30, 0.78)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  vegBadge: {
    backgroundColor: colors.dietary.veg,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  badgeText: {
    fontWeight: '800',
    fontSize: 10,
    letterSpacing: 0.4,
  },
  favButton: {
    position: 'absolute',
    top: 20,
    right: 20,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(2, 6, 12, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  offerOverlay: {
    position: 'absolute',
    bottom: 10,
    left: 12,
    right: 12,
  },
  offerText: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
    textShadowColor: 'rgba(0,0,0,0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  body: {
    paddingTop: 10,
    paddingHorizontal: 4,
    gap: 3,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'nowrap',
  },
  starCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingText: {
    fontWeight: '700',
  },
  dot: {
    fontWeight: '700',
  },
  etaText: {
    fontWeight: '700',
  },
  costText: {
    flexShrink: 1,
  },
  cuisines: {
    marginTop: 2,
  },
});
