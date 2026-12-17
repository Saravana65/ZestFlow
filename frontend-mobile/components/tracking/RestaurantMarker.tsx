import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { colors, radius, shadows, spacing } from '@/theme';

export interface RestaurantMarkerProps {
  name: string;
}

export function RestaurantMarker({ name }: RestaurantMarkerProps) {
  return (
    <View style={styles.container} testID="restaurant-marker">
      <View style={styles.pin}>
        <Ionicons name="restaurant" size={14} color={colors.text.inverse} />
      </View>
      <View style={styles.labelPill}>
        <AppText variant="badge" numberOfLines={1}>
          {name}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 2,
    maxWidth: 110,
  },
  pin: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.brand.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.text.inverse,
    ...shadows.sm,
  },
  labelPill: {
    backgroundColor: colors.surface.card,
    paddingHorizontal: spacing.xs,
    paddingVertical: 1,
    borderRadius: radius.xs,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
});
