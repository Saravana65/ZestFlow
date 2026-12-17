import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText, SectionHeader } from '@/components/common';
import { FoodImage, RatingBadge } from '@/components/food';
import {
  AnimatedFavouriteButton,
  ElasticScrollContainer,
  FadeSweep,
  MaskedEdgeContainer,
} from '@/components/motion';
import { DeliveryBenefitBadge } from '@/components/restaurant/DeliveryBenefitBadge';
import { useAppTheme, useHaptics } from '@/hooks';
import { Restaurant } from '@/models';
import {
  getDeliveryBenefitInfo,
  getRestaurantStartingPrice,
} from '@/services/restaurantPricingHelper';
import { useFavoritesStore } from '@/stores';
import { colors, getConcentricRadius, iconSizes, layout, radius, spacing } from '@/theme';
import { formatEtaRange, formatINR } from '@/utils';

export interface FeaturedRestaurantsCarouselProps {
  restaurants: Restaurant[];
  onRestaurantPress: (restaurant: Restaurant) => void;
}

const PORTRAIT_CARD_WIDTH = 172;

export function FeaturedRestaurantsCarousel({
  restaurants,
  onRestaurantPress,
}: FeaturedRestaurantsCarouselProps) {
  const { palette, getCardDepthStyle } = useAppTheme();
  const haptics = useHaptics();
  const favoriteIds = useFavoritesStore((s) => s.favoriteRestaurantIds);
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);

  if (restaurants.length === 0) return null;

  const innerRadius = getConcentricRadius(radius.xl, 6);

  return (
    <View style={styles.wrapper} testID="featured-restaurants-carousel">
      <FadeSweep direction="bottom">
        <View style={styles.headerPad}>
          <SectionHeader
            title="Newly featured for you"
            subtitle="Portrait picks with verified starting prices"
          />
        </View>
      </FadeSweep>

      <MaskedEdgeContainer fadeWidth={20}>
        <ElasticScrollContainer direction="horizontal">
          <FlatList
            data={restaurants}
            horizontal
            initialNumToRender={4}
            maxToRenderPerBatch={4}
            windowSize={3}
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => `feat-${item.id}`}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => {
              const isFavorite = favoriteIds.includes(item.id);
              const benefit = getDeliveryBenefitInfo(item);
              const startingPrice = getRestaurantStartingPrice(item.id);
              const etaLabel = formatEtaRange(item.etaMinutesMin, item.etaMinutesMax);

              return (
                <View
                  style={[
                    styles.card,
                    getCardDepthStyle('card'),
                    {
                      width: PORTRAIT_CARD_WIDTH,
                      backgroundColor: palette.surface.card,
                      borderColor: palette.border.subtle,
                    },
                  ]}
                >
                  <AnimatedPressable
                    onPress={() => onRestaurantPress(item)}
                    hapticFeedback
                    accessibilityRole="button"
                    accessibilityLabel={`${item.name}, rated ${item.rating}, ${etaLabel}`}
                  >
                    <View style={styles.imagePad}>
                      <FoodImage
                        uri={item.imageUrl}
                        aspectRatio={0.88}
                        borderRadius={innerRadius}
                        showBottomScrim
                        accessibilityLabel={item.name}
                      >
                        <View style={styles.topOverlay}>
                          {benefit ? <DeliveryBenefitBadge benefit={benefit} /> : <View />}
                          <View style={styles.heartSpacer} />
                        </View>

                        <View style={styles.bottomOverlay}>
                          {item.offer ? (
                            <AppText variant="captionBold" color={colors.text.inverse} numberOfLines={1}>
                              {item.offer.badgeText}
                            </AppText>
                          ) : null}
                          {startingPrice !== null ? (
                            <View style={styles.startingPill}>
                              <AppText variant="overline" color={colors.text.inverse}>
                                ITEMS AT {formatINR(startingPrice)}
                              </AppText>
                            </View>
                          ) : null}
                        </View>
                      </FoodImage>
                    </View>

                    <View style={styles.body}>
                      <AppText
                        variant="subtitle"
                        color={palette.text.primary}
                        numberOfLines={1}
                      >
                        {item.name}
                      </AppText>
                      <View style={styles.metaRow}>
                        <RatingBadge rating={item.rating} compact />
                        <AppText variant="captionBold" color={palette.text.secondary} numberOfLines={1}>
                          • {etaLabel}
                        </AppText>
                      </View>
                      <AppText variant="caption" color={palette.text.tertiary} numberOfLines={1}>
                        {item.cuisines.join(', ')}
                      </AppText>
                    </View>
                  </AnimatedPressable>

                  <View style={styles.heartButton}>
                    <AnimatedFavouriteButton
                      testID={`featured-fav-${item.id}`}
                      isFavorite={isFavorite}
                      onToggle={() => {
                        haptics.selection();
                        toggleFavorite(item.id);
                      }}
                      accessibilityLabel={
                        isFavorite
                          ? `Remove ${item.name} from favourites`
                          : `Add ${item.name} to favourites`
                      }
                      size={iconSizes.sm}
                    />
                  </View>
                </View>
              );
            }}
          />
        </ElasticScrollContainer>
      </MaskedEdgeContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm,
  },
  headerPad: {
    paddingHorizontal: layout.screenHorizontal,
  },
  listContent: {
    paddingHorizontal: layout.screenHorizontal,
    gap: spacing.md,
    paddingBottom: spacing.xs,
  },
  card: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    position: 'relative',
  },
  imagePad: {
    padding: 4,
    paddingBottom: 0,
  },
  topOverlay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.xs,
  },
  heartSpacer: {
    width: 30,
    height: 30,
  },
  bottomOverlay: {
    padding: spacing.xs,
    gap: 2,
  },
  startingPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(22, 25, 30, 0.78)',
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  body: {
    padding: spacing.sm,
    gap: 3,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  heartButton: {
    position: 'absolute',
    top: spacing.xs + 6,
    right: spacing.xs + 6,
    zIndex: 4,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(22, 25, 30, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
