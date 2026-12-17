import React from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { REVIEW_TAG_BY_ID } from '@/data/reviewTags';
import { OrderReviewRecord } from '@/models';
import { colors, radius, shadows, spacing } from '@/theme';
import { formatISTTimeLabel } from '@/utils';

export interface ReviewListProps {
  reviews: OrderReviewRecord[];
  emptyMessage?: string;
}

export function ReviewList({
  reviews,
  emptyMessage = 'No verified local reviews match this filter yet.',
}: ReviewListProps) {
  if (reviews.length === 0) {
    return (
      <View style={styles.emptyBox} testID="review-list-empty">
        <AppText variant="bodySmall" color={colors.text.secondary} align="center">
          {emptyMessage}
        </AppText>
      </View>
    );
  }

  return (
    <FlatList
      data={reviews}
      keyExtractor={(item) => item.id}
      scrollEnabled={false}
      contentContainerStyle={styles.list}
      renderItem={({ item }) => (
        <View style={styles.card} testID={`review-item-${item.id}`}>
          <View style={styles.topRow}>
            <View style={styles.ratingPill}>
              <AppText variant="captionBold" color={colors.text.inverse}>
                {item.overallRating.toFixed(1)} ★
              </AppText>
            </View>
            <AppText variant="caption" color={colors.text.tertiary}>
              {formatISTTimeLabel(Date.parse(item.createdAtIso))} •{' '}
              {item.verificationStatus === 'VERIFIED_SIMULATION_ORDER'
                ? 'Verified Sim Order'
                : 'Demo Fixture'}
            </AppText>
          </View>

          {item.foodItemName ? (
            <AppText variant="captionBold" color={colors.brand.primaryDark}>
              {item.foodItemName}
            </AppText>
          ) : null}

          {item.writtenFeedback ? (
            <AppText variant="bodySmall">{item.writtenFeedback}</AppText>
          ) : null}

          {item.selectedTags.length > 0 ? (
            <View style={styles.tagsRow}>
              {item.selectedTags.map((tagId) => {
                const tag = REVIEW_TAG_BY_ID[tagId];
                if (!tag) return null;
                return (
                  <View key={tagId} style={styles.tagPill}>
                    <AppText variant="badge" color={colors.text.secondary}>
                      {tag.label}
                    </AppText>
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    gap: spacing.sm,
  },
  emptyBox: {
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.surface.card,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    gap: spacing.xs,
    ...shadows.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  ratingPill: {
    backgroundColor: colors.status.success,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: 2,
  },
  tagPill: {
    backgroundColor: colors.surface.muted,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
});
