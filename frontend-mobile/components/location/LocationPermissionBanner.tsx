import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { AppButton, AppText } from '@/components/common';
import { useAppTheme } from '@/hooks';
import { colors, iconSizes, radius, spacing } from '@/theme';

export interface LocationPermissionBannerProps {
  onPermissionGranted?: () => void;
  onFallbackManual?: () => void;
}

/**
 * Contextual location permission recovery banner.
 * Never loops permission prompts after denial; always offers manual/campus fallbacks.
 */
export function LocationPermissionBanner({
  onPermissionGranted,
  onFallbackManual,
}: LocationPermissionBannerProps) {
  const { palette } = useAppTheme();
  const [status, setStatus] = useState<'prompt' | 'granted' | 'denied' | 'unavailable'>('prompt');

  if (status === 'granted') {
    return null;
  }

  const handleEnablePress = () => {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        () => {
          setStatus('granted');
          onPermissionGranted?.();
        },
        () => {
          setStatus('denied');
        },
        { timeout: 5000 },
      );
      return;
    }
    Linking.openSettings?.().catch(() => {
      setStatus('unavailable');
    });
  };

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: palette.surface.warningTint,
          borderColor: palette.border.accent,
        },
      ]}
      testID="location-permission-banner"
    >
      <View style={styles.row}>
        <Ionicons name="location-outline" size={iconSizes.md} color={colors.brand.primary} />
        <View style={styles.textCol}>
          <AppText variant="captionBold" color={palette.text.primary}>
            {status === 'denied'
              ? 'Location access is off in browser/device settings'
              : 'Location permission is off'}
          </AppText>
          <AppText variant="caption" color={palette.text.secondary}>
            {status === 'denied'
              ? 'Choose a saved address, campus gate, or enter location manually below.'
              : 'Enable location access or pick a campus delivery point below.'}
          </AppText>
        </View>
        {status === 'prompt' ? (
          <AppButton label="ENABLE" size="sm" onPress={handleEnablePress} />
        ) : onFallbackManual ? (
          <AppButton
            label="Manual"
            size="sm"
            variant="outline"
            onPress={onFallbackManual}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
});
