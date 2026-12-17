import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { MaskedReveal } from '@/components/motion';
import { LivePulseAggregate } from '@/models';
import { colors, radius, shadows, spacing } from '@/theme';

export interface KitchenQualityBreakdownProps {
  aggregate: LivePulseAggregate;
}

const ASPECTS: {
  key: keyof LivePulseAggregate['aspectAverages'];
  label: string;
}[] = [
  { key: 'taste', label: 'Taste' },
  { key: 'freshness', label: 'Freshness' },
  { key: 'packaging', label: 'Packaging' },
  { key: 'portion', label: 'Portion Satisfaction' },
  { key: 'preparationExperience', label: 'Preparation Experience' },
];

export function KitchenQualityBreakdown({
  aggregate,
}: KitchenQualityBreakdownProps) {
  return (
    <View style={styles.card} testID="kitchen-quality-breakdown">
      <AppText variant="subtitle">Kitchen Quality Breakdown (48h)</AppText>
      <MaskedReveal visible>
        <View style={styles.list}>
        {ASPECTS.map(({ key, label }) => {
          const val = aggregate.aspectAverages[key];
          const pct = val !== null ? Math.min(100, Math.max(0, (val / 5) * 100)) : 0;

          return (
            <View key={key} style={styles.row}>
              <View style={styles.labelRow}>
                <AppText variant="bodySmall">{label}</AppText>
                <AppText
                  variant="captionBold"
                  color={val !== null ? colors.text.primary : colors.text.tertiary}
                >
                  {val !== null ? `${val.toFixed(1)} / 5` : 'Not enough feedback'}
                </AppText>
              </View>
              <View style={styles.track}>
                {val !== null ? (
                  <View
                    style={[
                      styles.fill,
                      {
                        width: `${pct}%`,
                        backgroundColor:
                          val >= 3.8
                            ? colors.status.success
                            : val >= 2.8
                              ? colors.brand.primary
                              : colors.status.error,
                      },
                    ]}
                  />
                ) : null}
              </View>
            </View>
          );
        })}
        </View>
      </MaskedReveal>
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
  list: {
    gap: spacing.sm,
  },
  row: {
    gap: 4,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.background.tertiary,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 3,
  },
});
