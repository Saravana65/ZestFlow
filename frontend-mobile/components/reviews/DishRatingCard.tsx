import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { FoodImage } from '@/components/food/FoodImage';
import { ALL_REVIEW_TAGS } from '@/data/reviewTags';
import { useHaptics } from '@/hooks';
import { DietaryType, ImageAssetSource, ReviewAspectRatings } from '@/models';
import { colors, radius, shadows, spacing } from '@/theme';

import { ReviewCommentInput } from './ReviewCommentInput';
import { StarRatingSelector } from './StarRatingSelector';

export interface DishRatingCardProps {
  foodItemId: string;
  name: string;
  dietaryType: DietaryType;
  imageUrl?: ImageAssetSource;
  alreadyReviewed?: boolean;
  overallRating: number | null;
  aspects: ReviewAspectRatings;
  selectedTags: string[];
  comment: string;
  onChangeRating: (rating: number) => void;
  onChangeAspect: (key: keyof ReviewAspectRatings, rating: number) => void;
  onToggleTag: (tagId: string) => void;
  onChangeComment: (text: string) => void;
}

export function DishRatingCard({
  foodItemId,
  name,
  dietaryType,
  imageUrl,
  alreadyReviewed = false,
  overallRating,
  aspects,
  selectedTags,
  comment,
  onChangeRating,
  onChangeAspect,
  onToggleTag,
  onChangeComment,
}: DishRatingCardProps) {
  const { selection } = useHaptics();
  const dishTags = ALL_REVIEW_TAGS.filter((t) => t.applicableTo.includes('FOOD_ITEM'));

  if (alreadyReviewed) {
    return (
      <View style={styles.card} testID={`dish-rating-completed-${foodItemId}`}>
        <AppText variant="subtitle">{name}</AppText>
        <AppText variant="bodySmall" color={colors.status.successDark}>
          Reviewed — dish feedback already submitted for this order.
        </AppText>
      </View>
    );
  }

  return (
    <View style={styles.card} testID={`dish-rating-card-${foodItemId}`}>
      <View style={styles.topRow}>
        {imageUrl ? (
          <FoodImage
            uri={imageUrl}
            aspectRatio={1}
            borderRadius={radius.md}
            style={styles.thumb}
          />
        ) : null}
        <View style={styles.titleBlock}>
          <AppText variant="subtitle" numberOfLines={2}>
            {name}
          </AppText>
          <AppText variant="caption" color={colors.text.tertiary}>
            {dietaryType === 'veg' ? 'Vegetarian' : dietaryType === 'egg' ? 'Contains Egg' : 'Non-Vegetarian'}
          </AppText>
        </View>
      </View>

      <StarRatingSelector
        value={overallRating}
        onChange={onChangeRating}
        label="Dish Rating"
        testIDPrefix={`dish-star-${foodItemId}`}
      />

      <View style={styles.aspects}>
        <StarRatingSelector
          value={aspects.taste ?? null}
          onChange={(r) => onChangeAspect('taste', r)}
          size={18}
          label="Taste (Optional)"
          testIDPrefix={`dish-taste-${foodItemId}`}
        />
        <StarRatingSelector
          value={aspects.freshness ?? null}
          onChange={(r) => onChangeAspect('freshness', r)}
          size={18}
          label="Freshness (Optional)"
          testIDPrefix={`dish-fresh-${foodItemId}`}
        />
        <StarRatingSelector
          value={aspects.portion ?? null}
          onChange={(r) => onChangeAspect('portion', r)}
          size={18}
          label="Portion (Optional)"
          testIDPrefix={`dish-portion-${foodItemId}`}
        />
      </View>

      <View style={styles.tagsWrap}>
        {dishTags.map((tag) => {
          const active = selectedTags.includes(tag.id);
          return (
            <AnimatedPressable
              key={tag.id}
              onPress={() => {
                selection();
                onToggleTag(tag.id);
              }}
              style={[styles.tagChip, active && styles.tagChipActive]}
            >
              <AppText
                variant="caption"
                color={active ? colors.brand.primaryDark : colors.text.secondary}
              >
                {tag.label}
              </AppText>
            </AnimatedPressable>
          );
        })}
      </View>

      <ReviewCommentInput
        value={comment}
        onChangeText={onChangeComment}
        placeholder="Optional notes about taste, freshness, or portion"
        testID={`dish-comment-${foodItemId}`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    gap: spacing.md,
    ...shadows.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  thumb: {
    width: 56,
    height: 56,
  },
  titleBlock: {
    flex: 1,
    gap: 2,
  },
  aspects: {
    gap: spacing.xs,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  tagChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.muted,
  },
  tagChipActive: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.brand.primaryTint,
  },
});
