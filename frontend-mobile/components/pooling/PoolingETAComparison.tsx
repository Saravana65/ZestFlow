import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { PoolingQuote } from '@/models';
import { fromPaise } from '@/services';
import { colors, radius, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface PoolingETAComparisonProps {
  quote: PoolingQuote;
}

export function PoolingETAComparison({ quote }: PoolingETAComparisonProps) {
  if (quote.eligibility !== 'ELIGIBLE') {
    return null;
  }

  const savingsRupees = fromPaise(quote.estimatedSavingsPaise);

  return (
    <View style={styles.card} testID="pooling-eta-comparison">
      <View style={styles.row}>
        <AppText variant="caption" color={colors.text.secondary}>
          Standard: {quote.standardEtaMin}–{quote.standardEtaMax} mins
        </AppText>
        <AppText variant="captionBold" color={colors.brand.primaryDark}>
          Campus Pool: {quote.pooledEtaMin}–{quote.pooledEtaMax} mins
        </AppText>
      </View>
      <AppText variant="caption" color={colors.text.secondary}>
        Save {formatINR(savingsRupees)} with approximately {quote.additionalWaitMinutes} additional minutes (simulated shared stops).
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface.muted,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    gap: 4,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
});
