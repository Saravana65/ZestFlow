import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { FoodImage } from '@/components/food';
import { SearchSuggestion } from '@/models';
import { colors, iconSizes, imageAspectRatios, radius, spacing } from '@/theme';

export interface SearchSuggestionsProps {
  query: string;
  suggestions: SearchSuggestion[];
  onSelectSuggestion: (suggestion: SearchSuggestion) => void;
}

function HighlightedLabel({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) {
    return <AppText variant="subtitle" numberOfLines={1}>{text}</AppText>;
  }
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) {
    return <AppText variant="subtitle" numberOfLines={1}>{text}</AppText>;
  }

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + q.length);
  const after = text.slice(idx + q.length);

  return (
    <AppText variant="subtitle" numberOfLines={1}>
      {before}
      <AppText variant="subtitle" color={colors.brand.primary}>
        {match}
      </AppText>
      {after}
    </AppText>
  );
}

export function SearchSuggestions({
  query,
  suggestions,
  onSelectSuggestion,
}: SearchSuggestionsProps) {
  if (suggestions.length === 0) return null;

  return (
    <View style={styles.container}>
      {suggestions.map((item) => (
        <AnimatedPressable
          key={item.id}
          onPress={() => onSelectSuggestion(item)}
          hapticFeedback
          accessibilityRole="button"
          accessibilityLabel={`${item.text}, ${item.subtitle ?? item.type}`}
          style={styles.row}
        >
          {item.imageUrl ? (
            <FoodImage
              uri={item.imageUrl}
              aspectRatio={imageAspectRatios.square}
              borderRadius={radius.sm}
              style={styles.thumb}
            />
          ) : (
            <View style={styles.iconFallback}>
              <Ionicons name="search" size={iconSizes.sm} color={colors.text.secondary} />
            </View>
          )}

          <View style={styles.textCol}>
            <HighlightedLabel text={item.text} query={query} />
            <AppText variant="caption" color={colors.text.tertiary} numberOfLines={1}>
              {item.subtitle ?? item.type}
            </AppText>
          </View>

          <View style={styles.typePill}>
            <AppText variant="overline" color={colors.text.secondary}>
              {item.type.toUpperCase()}
            </AppText>
          </View>
        </AnimatedPressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background.primary,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
    gap: spacing.md,
  },
  thumb: {
    width: 42,
    height: 42,
  },
  iconFallback: {
    width: 42,
    height: 42,
    borderRadius: radius.sm,
    backgroundColor: colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: spacing.xxs,
  },
  typePill: {
    backgroundColor: colors.background.secondary,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.xs,
  },
});
