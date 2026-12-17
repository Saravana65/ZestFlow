import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppButton, AppText } from '@/components/common';
import { colors, iconSizes, radius, spacing } from '@/theme';

export interface SearchEmptyStateProps {
  query: string;
  suggestedCorrection: string | null;
  hasActiveFilters: boolean;
  onApplyCorrection?: (correction: string) => void;
  onClearFilters?: () => void;
  onResetSearch?: () => void;
}

export function SearchEmptyState({
  query,
  suggestedCorrection,
  hasActiveFilters,
  onApplyCorrection,
  onClearFilters,
  onResetSearch,
}: SearchEmptyStateProps) {
  return (
    <View style={styles.box}>
      <Ionicons name="search-outline" size={iconSizes.xxl} color={colors.text.tertiary} />
      <AppText variant="title" align="center">
        No results for "{query}"
      </AppText>
      <AppText variant="bodySmall" color={colors.text.secondary} align="center">
        {hasActiveFilters
          ? 'Your active filters may be hiding matching restaurants or dishes.'
          : 'Try a different dish name, cuisine, locality, or student budget query.'}
      </AppText>

      {suggestedCorrection && onApplyCorrection ? (
        <AnimatedPressable
          onPress={() => onApplyCorrection(suggestedCorrection)}
          hapticFeedback
          style={styles.correctionPill}
        >
          <AppText variant="captionBold" color={colors.brand.primary}>
            Did you mean "{suggestedCorrection}"?
          </AppText>
        </AnimatedPressable>
      ) : null}

      <View style={styles.actions}>
        {hasActiveFilters && onClearFilters ? (
          <AppButton label="Clear Filters" variant="outline" onPress={onClearFilters} />
        ) : null}
        {onResetSearch ? (
          <AppButton label="Explore Popular Searches" onPress={onResetSearch} />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    margin: spacing.base,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.background.primary,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    alignItems: 'center',
    gap: spacing.sm,
  },
  correctionPill: {
    backgroundColor: colors.brand.primaryTint,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
