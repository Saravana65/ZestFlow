import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import { CampusLocation } from '@/models';
import { colors, radius, shadows, spacing } from '@/theme';

export interface DeliveryAddressCardProps {
  location: CampusLocation | null;
  onChangeLocation: () => void;
  disabled?: boolean;
}

export function DeliveryAddressCard({
  location,
  onChangeLocation,
  disabled = false,
}: DeliveryAddressCardProps) {
  const { light } = useHaptics();

  const handleChange = () => {
    if (disabled) return;
    light();
    onChangeLocation();
  };

  return (
    <View style={styles.card} testID="delivery-address-card">
      <View style={styles.headerRow}>
        <View style={styles.iconWrap}>
          <Ionicons name="location" size={18} color={colors.brand.primary} />
        </View>
        <View style={styles.headerText}>
          <AppText variant="overline" color={colors.text.secondary}>
            DELIVER TO (DEMO CAMPUS LOCATION)
          </AppText>
          <AppText variant="subtitle" numberOfLines={1}>
            {location ? location.label : 'Select a delivery location'}
          </AppText>
        </View>
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel="Change delivery location"
          disabled={disabled}
          onPress={handleChange}
          style={styles.changeButton}
          testID="checkout-change-location-button"
        >
          <AppText variant="captionBold" color={colors.brand.primary}>
            {location ? 'CHANGE' : 'SELECT'}
          </AppText>
        </AnimatedPressable>
      </View>

      {location ? (
        <View style={styles.details}>
          <View style={styles.badgeRow}>
            <View style={styles.categoryBadge}>
              <AppText variant="badge" color={colors.brand.primary}>
                {location.categoryLabel}
              </AppText>
            </View>
            {location.buildingOrGate ? (
              <View style={styles.gateBadge}>
                <AppText variant="badge" color={colors.text.secondary}>
                  {location.buildingOrGate}
                </AppText>
              </View>
            ) : null}
          </View>

          <AppText variant="bodySmall" color={colors.text.secondary} numberOfLines={2}>
            {location.campusName}
          </AppText>

          {location.landmark ? (
            <AppText variant="caption" color={colors.text.tertiary} numberOfLines={1}>
              Landmark: {location.landmark}
            </AppText>
          ) : null}
        </View>
      ) : (
        <AppText variant="bodySmall" color={colors.status.error} style={styles.missingText}>
          Choose a campus gate, hostel, or academic block to place your demo order.
        </AppText>
      )}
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
    gap: spacing.sm,
    ...shadows.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brand.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  changeButton: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  details: {
    paddingLeft: 48,
    gap: spacing.xs,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  categoryBadge: {
    backgroundColor: colors.brand.primaryTint,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  gateBadge: {
    backgroundColor: colors.surface.muted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  missingText: {
    paddingLeft: 48,
  },
});
