import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import {
  AnimatedIconTransition,
  AnimatedSegmentedControl,
  StagedFocusContainer,
} from '@/components/motion';
import { CampusPoolDeliveryCard } from '@/components/pooling/CampusPoolDeliveryCard';
import { useAppTheme, useHaptics } from '@/hooks';
import { CheckoutDeliveryMode, PoolingQuote } from '@/models';
import { fromPaise, STANDARD_DELIVERY_FEE_PAISE } from '@/services';
import { colors, radius, shadows, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface DeliveryPreferenceCardProps {
  selectedMode: CheckoutDeliveryMode;
  onSelectMode: (mode: CheckoutDeliveryMode) => void;
  poolingQuote?: PoolingQuote | null;
  standardEtaLabel?: string;
  pickupLocationLabel?: string;
  onOpenPoolInfo?: () => void;
}

export function DeliveryPreferenceCard({
  selectedMode,
  onSelectMode,
  poolingQuote = null,
  standardEtaLabel,
  pickupLocationLabel,
  onOpenPoolInfo,
}: DeliveryPreferenceCardProps) {
  const { selection } = useHaptics();
  const { palette, getCardDepthStyle } = useAppTheme();

  const standardSelected = selectedMode === 'standard';
  const poolSelected = selectedMode === 'campus_pool';
  const standardFeeRupees = fromPaise(
    poolingQuote?.standardDeliveryFeePaise ?? STANDARD_DELIVERY_FEE_PAISE,
  );
  const resolvedStandardEta =
    standardEtaLabel ??
    (poolingQuote
      ? `${poolingQuote.standardEtaMin}–${poolingQuote.standardEtaMax} mins`
      : '20–30 mins');

  return (
    <View
      style={[
        styles.card,
        getCardDepthStyle('card'),
        {
          backgroundColor: palette.surface.card,
          borderColor: palette.border.subtle,
        },
      ]}
      testID="delivery-preference-card"
    >
      <View style={styles.headerRow}>
        <AppText variant="subtitle" color={palette.text.primary}>
          Delivery Mode
        </AppText>
        <AnimatedIconTransition
          active={poolSelected}
          activeName="people"
          inactiveName="person"
          size={18}
          activeColor={colors.status.success}
          inactiveColor={colors.brand.primary}
        />
      </View>

      <AnimatedSegmentedControl
        options={[
          { key: 'standard', label: 'Standard' },
          { key: 'campus_pool', label: 'Campus Pool' },
        ]}
        selectedKey={selectedMode}
        onSelect={(key) => onSelectMode(key as CheckoutDeliveryMode)}
        testIDPrefix="delivery-mode-pill"
      />

      <View style={styles.list}>
        <AnimatedPressable
          accessibilityRole="radio"
          accessibilityState={{ selected: standardSelected, disabled: false }}
          onPress={() => {
            selection();
            onSelectMode('standard');
          }}
          style={[styles.optionRow, standardSelected && styles.optionRowSelected]}
          testID="delivery-mode-standard"
        >
          <Ionicons
            name={standardSelected ? 'radio-button-on' : 'radio-button-off'}
            size={20}
            color={standardSelected ? colors.brand.primary : colors.text.tertiary}
          />
          <View style={styles.optionText}>
            <AppText variant="bodyMedium">Standard Delivery</AppText>
            <AppText variant="caption" color={colors.text.secondary}>
              {resolvedStandardEta} • {formatINR(standardFeeRupees)} delivery fee • Independent delivery
            </AppText>
          </View>
        </AnimatedPressable>

        <StagedFocusContainer focused={poolSelected}>
          <CampusPoolDeliveryCard
            quote={poolingQuote}
            selected={poolSelected}
            pickupLocationLabel={pickupLocationLabel}
            onSelect={() => onSelectMode('campus_pool')}
            onOpenInfo={() => onOpenPoolInfo?.()}
          />
        </StagedFocusContainer>
      </View>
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
    gap: spacing.md,
    ...shadows.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  list: {
    gap: spacing.sm,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.background.primary,
  },
  optionRowSelected: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.brand.primaryTint,
  },
  optionRowDisabled: {
    backgroundColor: colors.surface.muted,
    opacity: 0.78,
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  previewBadge: {
    backgroundColor: colors.background.tertiary,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
});
