import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { CampusLocation } from '@/models';
import { colors, iconSizes, radius, shadows, spacing } from '@/theme';

export interface CampusLocationCardProps {
  location: CampusLocation;
  isSelected?: boolean;
  onPress: (location: CampusLocation) => void;
}

export function CampusLocationCard({
  location,
  isSelected = false,
  onPress,
}: CampusLocationCardProps) {
  return (
    <AnimatedPressable
      onPress={() => onPress(location)}
      hapticFeedback
      accessibilityRole="button"
      accessibilityLabel={`${location.label}, ${location.categoryLabel}`}
      style={[styles.card, isSelected && styles.selectedCard]}
    >
      <View style={styles.topRow}>
        <View style={styles.categoryPill}>
          <Ionicons name="school-outline" size={iconSizes.xs} color={colors.brand.primary} />
          <AppText variant="badge" color={colors.brand.primary}>
            {location.categoryLabel.toUpperCase()}
          </AppText>
        </View>
        {location.isDemoData ? (
          <AppText variant="overline" color={colors.text.tertiary}>
            DEMO GATE
          </AppText>
        ) : null}
      </View>

      <AppText variant="title" numberOfLines={1}>
        {location.label}
      </AppText>
      <AppText variant="bodySmall" color={colors.text.secondary} numberOfLines={2}>
        {location.buildingOrGate} • {location.landmark}
      </AppText>
      <AppText variant="caption" color={colors.text.tertiary} numberOfLines={1}>
        {location.campusName}
      </AppText>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: spacing.md,
    gap: spacing.xs,
    ...shadows.sm,
  },
  selectedCard: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.background.warmTint,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.brand.primaryTint,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.xs,
  },
});
