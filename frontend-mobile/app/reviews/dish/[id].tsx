import { useConnectionStore } from '@/stores/useConnectionStore';
import { AppButton } from '@/components/common';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AppText,
  FoodImage,
  IconButton,
  KitchenQualityBreakdown,
  LivePulseCard,
  LivePulseInfoSheet,
  ReviewList,
  ScreenContainer,
} from '@/components';
import { aggregateEntityReviews, demoRepository } from '@/services';
import { useReviewStore } from '@/stores';
import { colors, iconSizes, radius, spacing } from '@/theme';

export default function DishReviewsScreen() {
  const connected = useConnectionStore(s => s.operatingMode === 'connected');

  if (connected) return <ScreenContainer><AppText>Dish-level reviews are not available in Connected Mode.</AppText><AppButton label="Open restaurants" onPress={() => router.replace("/(tabs)/food")} /></ScreenContainer>;
  return <DemoScreen />;
}

function DemoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [infoVisible, setInfoVisible] = useState(false);
  const reviews = useReviewStore((s) => s.reviews);

  const foodItem = useMemo(
    () => (id ? demoRepository.getFoodItemById(id) : undefined),
    [id],
  );
  const dishReviews = useMemo(
    () =>
      reviews.filter((r) => r.reviewType === 'FOOD_ITEM' && r.foodItemId === id),
    [id, reviews],
  );

  const aggregate = useMemo(
    () =>
      aggregateEntityReviews({
        entityId: id ?? '',
        entityType: 'food_item',
        reviews,
        nowMs: Date.now(),
      }),
    [id, reviews],
  );

  return (
    <ScreenContainer edges={['top', 'bottom']} style={styles.root}>
      <View style={styles.topBar}>
        <IconButton
          icon={<Ionicons name="arrow-back" size={iconSizes.md} color={colors.text.primary} />}
          accessibilityLabel="Go back"
          onPress={() => router.back()}
        />
        <View style={styles.flex}>
          <AppText variant="title" numberOfLines={1}>
            {foodItem?.name ?? 'Dish Reviews'}
          </AppText>
          {foodItem?.restaurantName ? (
            <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
              {foodItem.restaurantName}
            </AppText>
          ) : null}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {foodItem ? (
          <View style={styles.dishHeader}>
            <FoodImage
              uri={foodItem.imageUrl}
              aspectRatio={1}
              borderRadius={radius.md}
              style={styles.dishThumb}
            />
            <View style={styles.flex}>
              <AppText variant="subtitle">{foodItem.name}</AppText>
              <AppText variant="caption" color={colors.text.secondary} numberOfLines={2}>
                {foodItem.description}
              </AppText>
            </View>
          </View>
        ) : null}

        <LivePulseCard
          aggregate={aggregate}
          onPressInfo={() => setInfoVisible(true)}
        />

        <KitchenQualityBreakdown aggregate={aggregate} />

        <ReviewList
          reviews={dishReviews}
          emptyMessage="No verified local reviews for this dish yet."
        />
      </ScrollView>

      <LivePulseInfoSheet
        visible={infoVisible}
        onClose={() => setInfoVisible(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background.secondary,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  dishHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface.card,
  },
  dishThumb: {
    width: 64,
    height: 64,
  },
});
