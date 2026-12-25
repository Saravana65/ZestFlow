import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { colors, radius, shadows, spacing } from '@/theme';

export interface DestinationMarkerProps {
  label: string;
}

export function DestinationMarker({ label }: DestinationMarkerProps) {
  return (
    <View style={styles.container} testID="destination-marker">
      <View style={styles.pin}>
        <Ionicons name="location" size={15} color={colors.text.inverse} />
      </View>
      <View style={styles.labelPill}>
        <AppText variant="badge" numberOfLines={1}>
          {label}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 2,
    maxWidth: 120,
  },
  pin: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.status.success,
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
