import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { useAppTheme, useHaptics } from '@/hooks';
import { colors, radius, spacing } from '@/theme';

export interface VegModeToggleProps {
  enabled: boolean;
  onToggle: (next: boolean) => void;
  testID?: string;
}

/**
 * Compact independent VEG toggle placed beside the homepage search bar.
 */
export function VegModeToggle({
  enabled,
  onToggle,
  testID = 'home-veg-toggle',
}: VegModeToggleProps) {
  const { palette } = useAppTheme();
  const { selection } = useHaptics();

  return (
    <AnimatedPressable
      onPress={() => {
        selection();
        onToggle(!enabled);
      }}
      hapticFeedback
      accessibilityRole="switch"
      accessibilityState={{ checked: enabled }}
      accessibilityLabel={`Vegetarian only mode ${enabled ? 'on' : 'off'}`}
      testID={testID}
      style={[
        styles.container,
        {
          backgroundColor: enabled ? palette.surface.successTint : palette.surface.card,
          borderColor: enabled ? colors.dietary.veg : palette.border.default,
        },
      ]}
    >
      <View style={styles.topRow}>
        <View style={[styles.vegBox, { borderColor: colors.dietary.veg }]}>
          <View style={[styles.vegDot, { backgroundColor: colors.dietary.veg }]} />
        </View>
        <AppText
          variant="overline"
          color={enabled ? colors.dietary.veg : palette.text.secondary}
        >
          VEG
        </AppText>
      </View>
      <View
        style={[
          styles.track,
          { backgroundColor: enabled ? colors.dietary.veg : palette.surface.interactive },
        ]}
      >
        <View
          style={[
            styles.thumb,
            { transform: [{ translateX: enabled ? 12 : 0 }] },
          ]}
        />
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 48,
    minWidth: 56,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  vegBox: {
    width: 10,
    height: 10,
    borderWidth: 1.2,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vegDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  track: {
    width: 28,
    height: 14,
    borderRadius: 7,
    padding: 2,
    justifyContent: 'center',
  },
  thumb: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
  },
});
