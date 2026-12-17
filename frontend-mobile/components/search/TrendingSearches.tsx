import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText, SectionHeader } from '@/components/common';
import { TrendingSearchEntry } from '@/data';
import { colors, iconSizes, radius, spacing } from '@/theme';

export interface TrendingSearchesProps {
  items: TrendingSearchEntry[];
  onSelect: (query: string) => void;
}

export function TrendingSearches({ items, onSelect }: TrendingSearchesProps) {
  return (
    <View style={styles.container}>
      <SectionHeader
        title="Popular & Trending Searches"
        subtitle="Curated demonstration picks"
      />

      <View style={styles.chipWrap}>
        {items.map((entry) => (
          <AnimatedPressable
            key={entry.id}
            onPress={() => onSelect(entry.query)}
            hapticFeedback
            accessibilityRole="button"
            accessibilityLabel={`Search ${entry.label}`}
            style={styles.chip}
          >
            <Ionicons name="trending-up" size={iconSizes.xs} color={colors.brand.primary} />
            <AppText variant="captionBold" color={colors.text.primary}>
              {entry.label}
            </AppText>
          </AnimatedPressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.background.primary,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
});
