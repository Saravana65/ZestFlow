import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { ALL_REVIEW_TAGS } from '@/data/reviewTags';
import { useHaptics } from '@/hooks';
import { ReviewAspectRatings } from '@/models';
import { colors, radius, shadows, spacing } from '@/theme';

import { ReviewCommentInput } from './ReviewCommentInput';
import { StarRatingSelector } from './StarRatingSelector';

export interface RestaurantRatingCardProps {
  restaurantName: string;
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

export function RestaurantRatingCard({
  restaurantName,
  alreadyReviewed = false,
  overallRating,
  aspects,
  selectedTags,
  comment,
  onChangeRating,
  onChangeAspect,
  onToggleTag,
  onChangeComment,
}: RestaurantRatingCardProps) {
  const { selection } = useHaptics();
  const restaurantTags = ALL_REVIEW_TAGS.filter((t) =>
    t.applicableTo.includes('RESTAURANT'),
  );

  if (alreadyReviewed) {
    return (
      <View style={styles.card} testID="restaurant-rating-completed">
        <AppText variant="subtitle">{restaurantName}</AppText>
        <AppText variant="bodySmall" color={colors.status.successDark}>
          Reviewed — restaurant feedback already submitted for this order.
        </AppText>
      </View>
    );
  }

  return (
    <View style={styles.card} testID="restaurant-rating-card">
      <AppText variant="subtitle">Rate Restaurant Experience</AppText>
      <AppText variant="caption" color={colors.text.secondary}>
        {restaurantName} • Kitchen & packaging quality (separate from traffic delays)
      </AppText>

      <StarRatingSelector
        value={overallRating}
        onChange={onChangeRating}
        label="Overall Restaurant Rating"
        testIDPrefix="rest-star"
      />

      <View style={styles.aspectsGrid}>
        <StarRatingSelector
          value={aspects.preparationExperience ?? null}
          onChange={(r) => onChangeAspect('preparationExperience', r)}
          size={20}
          label="Preparation Experience (Optional)"
          testIDPrefix="rest-prep-star"
        />
        <StarRatingSelector
          value={aspects.packaging ?? null}
          onChange={(r) => onChangeAspect('packaging', r)}
          size={20}
          label="Packaging Quality (Optional)"
          testIDPrefix="rest-pack-star"
        />
      </View>

      <View style={styles.tagsWrap}>
        {restaurantTags.map((tag) => {
          const active = selectedTags.includes(tag.id);
          return (
            <AnimatedPressable
              key={tag.id}
              onPress={() => {
                selection();
                onToggleTag(tag.id);
              }}
              style={[styles.tagChip, active && styles.tagChipActive]}
              testID={`rest-tag-${tag.id}`}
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
        testID="restaurant-review-comment"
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
  aspectsGrid: {
    gap: spacing.sm,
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
