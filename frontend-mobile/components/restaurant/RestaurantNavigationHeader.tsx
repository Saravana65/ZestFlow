import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Share, StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';

import { AppText, IconButton } from '@/components/common';
import { AnimatedFavouriteButton } from '@/components/motion';
import { useHaptics } from '@/hooks';
import { Restaurant } from '@/models';
import { useFavoritesStore } from '@/stores';
import { colors, iconSizes, spacing } from '@/theme';

export interface RestaurantNavigationHeaderProps {
  restaurant: Restaurant;
  scrollY?: SharedValue<number>;
  onBackPress: () => void;
  onSearchPress: () => void;
}

export function RestaurantNavigationHeader({
  restaurant,
  scrollY,
  onBackPress,
  onSearchPress,
}: RestaurantNavigationHeaderProps) {
  const haptics = useHaptics();
  const isFavorite = useFavoritesStore((s) =>
    s.favoriteRestaurantIds.includes(restaurant.id),
  );
  const toggleFavorite = useFavoritesStore((s) => s.toggleFavorite);

  const titleAnimStyle = useAnimatedStyle(() => {
    if (!scrollY) return { opacity: 1 };
    const opacity = interpolate(scrollY.value, [40, 96], [0, 1], Extrapolation.CLAMP);
    return { opacity };
  });

  const handleShare = async () => {
    haptics.light();
    try {
      await Share.share({
        message: `${restaurant.name} (${restaurant.branch.branchName}) — ${restaurant.cuisines.join(', ')} • ZestFlow Prototype Demo`,
      });
    } catch {
      // Ignore share cancellation
    }
  };

  return (
    <View style={styles.container}>
      <IconButton
        icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
        accessibilityLabel="Go back"
        variant="ghost"
        onPress={() => {
          haptics.light();
          onBackPress();
        }}
      />

      <Animated.View style={[styles.titleWrap, titleAnimStyle]}>
        <AppText variant="title" numberOfLines={1}>
          {restaurant.name}
        </AppText>
        <AppText variant="caption" color={colors.text.tertiary} numberOfLines={1}>
          {restaurant.etaMinutesMin}-{restaurant.etaMinutesMax} mins •{' '}
          {restaurant.branch.branchName}
        </AppText>
      </Animated.View>

      <View style={styles.actionsRow}>
        <IconButton
          icon={<Ionicons name="search" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Search within menu"
          variant="ghost"
          onPress={() => {
            haptics.light();
            onSearchPress();
          }}
        />
        <AnimatedFavouriteButton
          isFavorite={isFavorite}
          onToggle={() => toggleFavorite(restaurant.id)}
          accessibilityLabel={
            isFavorite ? 'Remove restaurant from favourites' : 'Add restaurant to favourites'
          }
          testID={`rest-header-fav-${restaurant.id}`}
        />
        <IconButton
          icon={<Ionicons name="share-social-outline" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Share restaurant"
          variant="ghost"
          onPress={handleShare}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
    backgroundColor: colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
    gap: spacing.xs,
  },
  titleWrap: {
    flex: 1,
    gap: spacing.xxs,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
