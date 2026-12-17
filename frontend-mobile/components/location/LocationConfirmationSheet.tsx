import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton, AppText } from '@/components/common';
import { BottomSheet } from '@/components/feedback';
import { useHaptics } from '@/hooks';
import { CampusLocation } from '@/models';
import { colors, iconSizes, radius, spacing } from '@/theme';

export interface LocationConfirmationSheetProps {
  visible: boolean;
  location: CampusLocation | null;
  onClose: () => void;
  onChangeLocation: () => void;
  onConfirm: (location: CampusLocation) => void;
}

export function LocationConfirmationSheet({
  visible,
  location,
  onClose,
  onChangeLocation,
  onConfirm,
}: LocationConfirmationSheetProps) {
  const haptics = useHaptics();

  if (!location) return null;

  const handleConfirm = () => {
    haptics.success();
    onConfirm(location);
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Confirm Delivery Location">
      <View style={styles.summaryCard}>
        <View style={styles.headerRow}>
          <View style={styles.pinCircle}>
            <Ionicons name="location" size={iconSizes.md} color={colors.brand.primary} />
          </View>
          <View style={styles.titleWrap}>
            <View style={styles.categoryBadge}>
              <AppText variant="badge" color={colors.brand.primary}>
                {location.categoryLabel.toUpperCase()}
              </AppText>
            </View>
            <AppText variant="title" numberOfLines={2}>
              {location.label}
            </AppText>
          </View>
        </View>

        <AppText variant="bodySmall" color={colors.text.secondary}>
          {location.buildingOrGate}
        </AppText>
        <AppText variant="caption" color={colors.text.tertiary}>
          {location.landmark} • {location.campusName}
        </AppText>
      </View>

      <View style={styles.actions}>
        <AppButton
          label="Confirm Location"
          fullWidth
          onPress={handleConfirm}
        />
        <AppButton
          label="Change Location"
          variant="outline"
          fullWidth
          onPress={onChangeLocation}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    backgroundColor: colors.surface.muted,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  pinCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.brand.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: {
    flex: 1,
    gap: spacing.xxs,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.brand.primaryTint,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xxs,
    borderRadius: radius.xs,
  },
  actions: {
    gap: spacing.sm,
  },
});
