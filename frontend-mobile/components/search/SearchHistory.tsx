import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText, SectionHeader } from '@/components/common';
import { colors, iconSizes, radius, spacing } from '@/theme';

export interface SearchHistoryProps {
  queries: string[];
  onSelectQuery: (query: string) => void;
  onRemoveQuery: (query: string) => void;
  onClearAll: () => void;
}

export function SearchHistory({
  queries,
  onSelectQuery,
  onRemoveQuery,
  onClearAll,
}: SearchHistoryProps) {
  if (queries.length === 0) return null;

  return (
    <View style={styles.container}>
      <SectionHeader
        title="Recent Searches"
        actionLabel="Clear all"
        onActionPress={onClearAll}
      />

      <View style={styles.chipWrap}>
        {queries.map((query) => (
          <View key={query} style={styles.chip}>
            <AnimatedPressable
              onPress={() => onSelectQuery(query)}
              hapticFeedback
              style={styles.chipMain}
            >
              <Ionicons name="time-outline" size={iconSizes.xs} color={colors.text.tertiary} />
              <AppText variant="captionBold" color={colors.text.primary} numberOfLines={1}>
                {query}
              </AppText>
            </AnimatedPressable>

            <AnimatedPressable
              onPress={() => onRemoveQuery(query)}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${query} from search history`}
            >
              <Ionicons name="close" size={iconSizes.xs} color={colors.text.tertiary} />
            </AnimatedPressable>
          </View>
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
    backgroundColor: colors.background.primary,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    gap: spacing.xs,
  },
  chipMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
