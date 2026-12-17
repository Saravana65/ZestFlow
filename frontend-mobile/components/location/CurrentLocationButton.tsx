import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppButton, AppText } from '@/components/common';
import { LocationPermissionStatus } from '@/models';
import { colors, iconSizes, radius, spacing } from '@/theme';

export interface CurrentLocationButtonProps {
  loading?: boolean;
  permissionStatus: LocationPermissionStatus;
  statusMessage?: string;
  onPress: () => void;
}

export function CurrentLocationButton({
  loading = false,
  permissionStatus,
  statusMessage,
  onPress,
}: CurrentLocationButtonProps) {
  const showWarning =
    permissionStatus === 'denied' ||
    permissionStatus === 'permanently_denied' ||
    permissionStatus === 'services_disabled';

  return (
    <View style={styles.wrapper}>
      <AnimatedPressable
        onPress={onPress}
        disabled={loading}
        hapticFeedback
        accessibilityRole="button"
        accessibilityLabel="Use my current location"
        style={styles.card}
      >
        <View style={styles.iconCircle}>
          {loading ? (
            <ActivityIndicator size="small" color={colors.brand.primary} />
          ) : (
            <Ionicons name="locate" size={iconSizes.md} color={colors.brand.primary} />
          )}
        </View>

        <View style={styles.textColumn}>
          <AppText variant="title" color={colors.brand.primary}>
            Use my current location
          </AppText>
          <AppText variant="caption" color={colors.text.secondary} numberOfLines={2}>
            Detects on-device GPS coordinates only (no external address lookup)
          </AppText>
        </View>

        <Ionicons name="chevron-forward" size={iconSizes.sm} color={colors.brand.primary} />
      </AnimatedPressable>

      {showWarning && statusMessage ? (
        <View style={styles.noticeBox}>
          <AppText variant="caption" color={colors.text.secondary}>
            {statusMessage}
          </AppText>
          {permissionStatus === 'permanently_denied' ? (
            <AppButton
              label="Open App Settings"
              size="sm"
              variant="outline"
              onPress={() => {
                Linking.openSettings().catch(() => {});
              }}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.sm,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.brand.primaryTint,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.brand.primaryTintStrong,
    padding: spacing.md,
    gap: spacing.md,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textColumn: {
    flex: 1,
    gap: spacing.xxs,
  },
  noticeBox: {
    backgroundColor: colors.status.warningBg,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
});
