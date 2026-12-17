import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { AppText, SectionHeader } from '@/components/common';
import { RestaurantCard } from '@/components/restaurant/RestaurantCard';
import { useResponsive } from '@/hooks';
import { Restaurant } from '@/models';
import { colors, layout, radius, spacing } from '@/theme';

export interface RestaurantSectionProps {
  title: string;
  subtitle?: string;
  restaurants: Restaurant[];
  actionLabel?: string;
  onActionPress?: () => void;
  onRestaurantPress: (restaurant: Restaurant) => void;
  emptyMessage?: string;
}

export function RestaurantSection({
  title,
  subtitle,
  restaurants,
  actionLabel,
  onActionPress,
  onRestaurantPress,
  emptyMessage = 'No matching demo restaurants in this collection yet.',
}: RestaurantSectionProps) {
  const { carouselCardWidth } = useResponsive();

  return (
    <View style={styles.wrapper}>
      <View style={styles.headerPad}>
        <SectionHeader
          title={title}
          subtitle={subtitle}
          actionLabel={actionLabel}
          onActionPress={onActionPress}
        />
      </View>

      {restaurants.length === 0 ? (
        <View style={styles.emptyBox}>
          <AppText variant="bodySmall" color={colors.text.tertiary}>
            {emptyMessage}
          </AppText>
        </View>
      ) : (
        <FlatList
          data={restaurants}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={carouselCardWidth + spacing.md}
          decelerationRate="fast"
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <RestaurantCard
              restaurant={item}
              width={carouselCardWidth}
              onPress={onRestaurantPress}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.md,
  },
  headerPad: {
    paddingHorizontal: layout.screenHorizontal,
  },
  listContent: {
    paddingHorizontal: layout.screenHorizontal,
    gap: spacing.md,
  },
  emptyBox: {
    marginHorizontal: layout.screenHorizontal,
    padding: spacing.base,
    borderRadius: radius.md,
    backgroundColor: colors.background.primary,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
});
