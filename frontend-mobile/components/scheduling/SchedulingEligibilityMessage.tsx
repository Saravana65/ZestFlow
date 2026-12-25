import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { SchedulingQuote } from '@/models';
import { colors, radius, spacing } from '@/theme';

export interface SchedulingEligibilityMessageProps {
  quote: SchedulingQuote;
  needsReview?: boolean;
  onConfirmReview?: () => void;
  onChangeTime?: () => void;
}

export function SchedulingEligibilityMessage({
  quote,
  needsReview = false,
  onConfirmReview,
  onChangeTime,
}: SchedulingEligibilityMessageProps) {
  const isEligible = quote.eligibility === 'ELIGIBLE' && !needsReview;

  return (
    <View
      style={[styles.box, isEligible ? styles.boxEligible : styles.boxWarning]}
      testID="scheduling-eligibility-message"
    >
      <Ionicons
        name={isEligible ? 'time-outline' : 'alert-circle-outline'}
        size={18}
        color={isEligible ? colors.status.successDark : colors.brand.gold}
      />
      <View style={styles.textBlock}>
        <AppText
          variant="captionBold"
          color={isEligible ? colors.status.successDark : colors.text.primary}
        >
          {quote.eligibilityTitle}
        </AppText>
        <AppText variant="caption" color={colors.text.secondary}>
          {quote.eligibilityMessage}
        </AppText>
        <View style={styles.actionsRow}>
          {needsReview && onConfirmReview ? (
            <AnimatedPressable
              accessibilityRole="button"
              onPress={onConfirmReview}
              testID="confirm-scheduling-review-button"
            >
              <AppText variant="captionBold" color={colors.brand.primary}>
                Confirm Updated Window
              </AppText>
            </AnimatedPressable>
          ) : null}
          {!isEligible && onChangeTime ? (
            <AnimatedPressable
              accessibilityRole="button"
              onPress={onChangeTime}
              testID="change-scheduled-time-button"
            >
              <AppText variant="captionBold" color={colors.brand.primary}>
                Choose Another Time
              </AppText>
            </AnimatedPressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  boxEligible: {
    backgroundColor: colors.status.successBg,
    borderColor: colors.status.success,
  },
  boxWarning: {
    backgroundColor: colors.brand.goldTint,
    borderColor: colors.brand.gold,
  },
  textBlock: {
    flex: 1,
    gap: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
});
