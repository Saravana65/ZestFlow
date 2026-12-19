import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { AppButton, AppText } from '@/components/common';
import { SkeletonLoader } from '@/components/feedback';
import { RestaurantCard } from '@/components/restaurant/RestaurantCard';
import { useResponsive } from '@/hooks';
import { Restaurant } from '@/models';
import { colors, layout, radius, spacing } from '@/theme';

export interface RestaurantResultsListProps {
  restaurants: Restaurant[];
  loading?: boolean;
  onRestaurantPress: (restaurant: Restaurant) => void;
  onClearFilters?: () => void;
  onEndReached?: () => void;
  ListHeaderComponent?: React.ReactElement;
  ListFooterComponent?: React.ReactElement;
}

export function RestaurantResultsList({
  restaurants,
  loading = false,
  onRestaurantPress,
  onClearFilters,
  onEndReached,
  ListHeaderComponent,
  ListFooterComponent,
}: RestaurantResultsListProps) {
  const { gridColumns, isWide, contentMaxWidth, horizontalPadding } = useResponsive();

  if (loading) {
    return (
      <View
        style={[
          styles.loadingWrap,
          isWide ? { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' } : undefined,
        ]}
      >
        {ListHeaderComponent}
        {[1, 2, 3].map((idx) => (
          <View key={idx} style={styles.skeletonCard}>
            <SkeletonLoader height={160} borderRadius={radius.lg} />
            <SkeletonLoader width="65%" height={18} borderRadius={radius.xs} />
            <SkeletonLoader width="40%" height={14} borderRadius={radius.xs} />
          </View>
        ))}
      </View>
    );
  }

  return (
    <FlatList
      key={`rest-grid-${gridColumns}`}
      data={restaurants}
      numColumns={gridColumns}
      keyExtractor={(item) => item.id}
      showsVerticalScrollIndicator={false}
      columnWrapperStyle={
        gridColumns > 1
          ? [
              styles.columnWrap,
              {
                maxWidth: contentMaxWidth,
                width: '100%',
                alignSelf: 'center',
                paddingHorizontal: horizontalPadding,
              },
            ]
          : undefined
      }
      contentContainerStyle={styles.listContent}
      ListHeaderComponent={ListHeaderComponent}
      ListFooterComponent={ListFooterComponent}
      initialNumToRender={8}
      maxToRenderPerBatch={10}
      windowSize={5}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.4}
      ListEmptyComponent={
        <View style={styles.emptyBox}>
          <AppText variant="title" align="center">
            No matching restaurants
          </AppText>
          <AppText variant="bodySmall" color={colors.text.secondary} align="center">
            Try adjusting or clearing your active filters to see all demonstration kitchens.
          </AppText>
          {onClearFilters ? (
            <AppButton label="Clear Filters" variant="outline" onPress={onClearFilters} />
          ) : null}
        </View>
      }
      renderItem={({ item }) => (
        <View
          style={
            gridColumns > 1
              ? { flex: 1 / gridColumns }
              : [
                  styles.cardWrap,
                  isWide ? { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' } : undefined,
                ]
          }
        >
          <RestaurantCard restaurant={item} onPress={onRestaurantPress} />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingBottom: spacing.xxl,
    gap: spacing.base,
  },
  columnWrap: {
    gap: spacing.base,
  },
  cardWrap: {
    paddingHorizontal: layout.screenHorizontal,
  },
  loadingWrap: {
    gap: spacing.base,
    paddingHorizontal: layout.screenHorizontal,
  },
  skeletonCard: {
    gap: spacing.xs,
  },
  emptyBox: {
    marginHorizontal: layout.screenHorizontal,
    marginTop: spacing.base,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.background.primary,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    alignItems: 'center',
    gap: spacing.sm,
  },
});
