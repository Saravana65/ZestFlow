import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { CampusLocation } from '@/models';
import { colors, radius, shadows, spacing } from '@/theme';

export interface CampusPickupCardProps {
  location: CampusLocation;
  deliveryInstructions?: string;
  isArrived?: boolean;
}

export function CampusPickupCard({
  location,
  deliveryInstructions,
  isArrived = false,
}: CampusPickupCardProps) {
  return (
    <View style={styles.card} testID="campus-pickup-card">
      <View style={styles.header}>
        <Ionicons name="school-outline" size={18} color={colors.status.successDark} />
        <AppText variant="subtitle" style={styles.title}>
          Campus Pickup Point
        </AppText>
        <View style={styles.pill}>
          <AppText variant="badge" color={colors.status.successDark}>
            {isArrived ? 'Arrived (Demo)' : location.categoryLabel}
          </AppText>
        </View>
      </View>

      <AppText variant="bodyMedium">{location.label}</AppText>
      <AppText variant="bodySmall" color={colors.text.secondary}>
        {location.buildingOrGate} • {location.campusName}
      </AppText>
      {location.landmark ? (
        <AppText variant="caption" color={colors.text.tertiary}>
          Landmark: {location.landmark}
        </AppText>
      ) : null}
      {deliveryInstructions ? (
        <AppText variant="caption" color={colors.text.secondary}>
          Instructions: {deliveryInstructions}
        </AppText>
      ) : null}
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
    gap: spacing.xs,
    ...shadows.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  title: {
    flex: 1,
  },
  pill: {
    backgroundColor: colors.status.successBg,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
});
