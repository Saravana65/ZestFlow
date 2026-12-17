import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { CampusLocation } from '@/models';
import { colors, iconSizes, radius, spacing } from '@/theme';

export interface LocationResultCardProps {
  location: CampusLocation;
  isSelected?: boolean;
  isSaved?: boolean;
  onSelect: (location: CampusLocation) => void;
  onToggleSave?: (location: CampusLocation) => void;
}

export function LocationResultCard({
  location,
  isSelected = false,
  isSaved = false,
  onSelect,
  onToggleSave,
}: LocationResultCardProps) {
  return (
    <View style={[styles.card, isSelected && styles.selectedCard]}>
      <AnimatedPressable
        onPress={() => onSelect(location)}
        hapticFeedback
        accessibilityRole="button"
        accessibilityLabel={`Select ${location.label}`}
        style={styles.mainTapArea}
      >
        <View style={styles.iconWrap}>
          <Ionicons
            name={isSelected ? 'location' : 'location-outline'}
            size={iconSizes.md}
            color={isSelected ? colors.brand.primary : colors.text.secondary}
          />
        </View>

        <View style={styles.body}>
          <View style={styles.titleRow}>
            <AppText variant="subtitle" numberOfLines={1} style={styles.title}>
              {location.label}
            </AppText>
            {location.isDemoData ? (
              <View style={styles.demoBadge}>
                <AppText variant="overline" color={colors.text.tertiary}>
                  DEMO
                </AppText>
              </View>
            ) : null}
          </View>

          <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
            {location.buildingOrGate}
          </AppText>
          <AppText variant="caption" color={colors.text.tertiary} numberOfLines={1}>
            {location.categoryLabel} • {location.landmark}
          </AppText>
        </View>
      </AnimatedPressable>

      {onToggleSave ? (
        <AnimatedPressable
          onPress={() => onToggleSave(location)}
          hapticFeedback
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={isSaved ? 'Remove from saved locations' : 'Save location'}
          style={styles.saveBtn}
        >
          <Ionicons
            name={isSaved ? 'bookmark' : 'bookmark-outline'}
            size={iconSizes.md}
            color={isSaved ? colors.brand.primary : colors.text.tertiary}
          />
        </AnimatedPressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.primary,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: spacing.md,
    gap: spacing.md,
  },
  mainTapArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  selectedCard: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.background.warmTint,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.background.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    gap: spacing.xxs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  title: {
    flex: 1,
  },
  demoBadge: {
    backgroundColor: colors.background.secondary,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.xs,
  },
  saveBtn: {
    padding: spacing.xs,
  },
});
