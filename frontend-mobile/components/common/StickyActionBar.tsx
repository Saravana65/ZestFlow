import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppButton } from '@/components/common/AppButton';
import { AppText } from '@/components/common/AppText';
import { useAppTheme } from '@/hooks/useAppTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { colors, layout, shadows, spacing } from '@/theme';

export interface StickyActionBarProps {
  primaryLabel: string;
  onPrimaryPress: () => void;
  primaryDisabled?: boolean;
  primaryLoading?: boolean;
  priceLabel?: string;
  subtitle?: string;
  secondaryLabel?: string;
  onSecondaryPress?: () => void;
  testID?: string;
}

/**
 * Standardized safe-area-aware sticky bottom bar with a single dominant primary CTA.
 */
export function StickyActionBar({
  primaryLabel,
  onPrimaryPress,
  primaryDisabled = false,
  primaryLoading = false,
  priceLabel,
  subtitle,
  secondaryLabel,
  onSecondaryPress,
  testID = 'sticky-action-bar',
}: StickyActionBarProps) {
  const insets = useSafeAreaInsets();
  const { palette } = useAppTheme();
  const { isWide, contentMaxWidth } = useResponsive();

  return (
    <View
      style={[
        styles.barOuter,
        {
          backgroundColor: palette.surface.card,
          borderTopColor: palette.border.subtle,
          paddingBottom: Math.max(insets.bottom, spacing.md),
        },
      ]}
      testID={testID}
    >
      <View
        style={[
          styles.bar,
          isWide ? { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' } : undefined,
        ]}
      >
      {priceLabel || subtitle ? (
        <View style={styles.metaCol}>
          {priceLabel ? (
            <AppText variant="h3" tabularNums numberOfLines={1}>
              {priceLabel}
            </AppText>
          ) : null}
          {subtitle ? (
            <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
              {subtitle}
            </AppText>
          ) : null}
        </View>
      ) : null}

      <View style={styles.actionsCol}>
        {secondaryLabel && onSecondaryPress ? (
          <AppButton
            label={secondaryLabel}
            variant="outline"
            onPress={onSecondaryPress}
          />
        ) : null}
        <View style={styles.primaryWrap}>
          <AppButton
            label={primaryLabel}
            variant="primary"
            fullWidth
            disabled={primaryDisabled}
            loading={primaryLoading}
            onPress={onPrimaryPress}
          />
        </View>
      </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  barOuter: {
    borderTopWidth: 1,
    paddingTop: spacing.md,
    paddingHorizontal: layout.screenHorizontal,
    ...shadows.floating,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  metaCol: {
    flex: 0.8,
    gap: 2,
  },
  actionsCol: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  primaryWrap: {
    flex: 1,
  },
});
