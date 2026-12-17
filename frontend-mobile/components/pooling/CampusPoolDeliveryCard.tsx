import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import { PoolingQuote } from '@/models';
import { fromPaise } from '@/services';
import { colors, radius, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface CampusPoolDeliveryCardProps {
  quote: PoolingQuote | null;
  selected: boolean;
  pickupLocationLabel?: string;
  onSelect: () => void;
  onOpenInfo: () => void;
}

export function CampusPoolDeliveryCard({
  quote,
  selected,
  pickupLocationLabel,
  onSelect,
  onOpenInfo,
}: CampusPoolDeliveryCardProps) {
  const { selection, light } = useHaptics();

  const isEligible = quote?.eligibility === 'ELIGIBLE';
  const savingsRupees = quote ? fromPaise(quote.estimatedSavingsPaise) : 0;
  const pooledFeeRupees = quote ? fromPaise(quote.pooledDeliveryFeePaise) : 0;

  return (
    <AnimatedPressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: !isEligible }}
      disabled={!isEligible}
      onPress={() => {
        if (!isEligible) return;
        selection();
        onSelect();
      }}
      style={[
        styles.card,
        selected && isEligible && styles.cardSelected,
        !isEligible && styles.cardDisabled,
      ]}
      testID="campus-pool-delivery-card"
    >
      <View style={styles.topRow}>
        <Ionicons
          name={selected && isEligible ? 'radio-button-on' : 'radio-button-off'}
          size={20}
          color={
            !isEligible
              ? colors.text.muted
              : selected
                ? colors.brand.primary
                : colors.text.tertiary
          }
        />

        <View style={styles.titleBlock}>
          <View style={styles.headingRow}>
            <AppText
              variant="bodyMedium"
              color={isEligible ? colors.text.primary : colors.text.tertiary}
            >
              Campus Pool
            </AppText>
            {isEligible && savingsRupees > 0 ? (
              <View style={styles.savingsBadge}>
                <AppText variant="badge" color={colors.status.successDark}>
                  Save {formatINR(savingsRupees)} (Demo)
                </AppText>
              </View>
            ) : (
              <View style={styles.unavailableBadge}>
                <AppText variant="badge" color={colors.text.tertiary}>
                  Unavailable
                </AppText>
              </View>
            )}
          </View>

          {quote ? (
            isEligible ? (
              <AppText variant="caption" color={colors.text.secondary}>
                {quote.pooledEtaMin}–{quote.pooledEtaMax} mins • {formatINR(pooledFeeRupees)} delivery fee (Simulated)
              </AppText>
            ) : (
              <AppText variant="caption" color={colors.text.tertiary}>
                {quote.eligibilityTitle}
              </AppText>
            )
          ) : (
            <AppText variant="caption" color={colors.text.tertiary}>
              Checking campus delivery options...
            </AppText>
          )}
        </View>

        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel="Learn how Campus Pool works"
          hitSlop={8}
          onPress={() => {
            light();
            onOpenInfo();
          }}
          style={styles.infoButton}
          testID="campus-pool-info-button"
        >
          <Ionicons name="information-circle-outline" size={20} color={colors.brand.primary} />
        </AnimatedPressable>
      </View>

      {isEligible && quote ? (
        <View style={styles.details}>
          <AppText variant="caption" color={colors.text.secondary}>
            Share a delivery with compatible orders heading towards{' '}
            {pickupLocationLabel ?? 'your campus pickup point'}.
          </AppText>
        </View>
      ) : null}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.background.primary,
    gap: spacing.xs,
  },
  cardSelected: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.brand.primaryTint,
  },
  cardDisabled: {
    backgroundColor: colors.surface.muted,
    opacity: 0.82,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  titleBlock: {
    flex: 1,
    gap: 3,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  savingsBadge: {
    backgroundColor: colors.status.successBg,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  unavailableBadge: {
    backgroundColor: colors.background.tertiary,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  infoButton: {
    padding: 2,
  },
  details: {
    paddingLeft: 32,
  },
});
