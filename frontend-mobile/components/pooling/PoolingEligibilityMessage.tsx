import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { PoolingQuote } from '@/models';
import { colors, radius, spacing } from '@/theme';

export interface PoolingEligibilityMessageProps {
  quote: PoolingQuote;
  needsReview?: boolean;
  onConfirmReview?: () => void;
}

export function PoolingEligibilityMessage({
  quote,
  needsReview = false,
  onConfirmReview,
}: PoolingEligibilityMessageProps) {
  const isEligible = quote.eligibility === 'ELIGIBLE' && !needsReview;

  return (
    <View
      style={[styles.box, isEligible ? styles.boxEligible : styles.boxWarning]}
      testID="pooling-eligibility-message"
    >
      <Ionicons
        name={isEligible ? 'checkmark-circle-outline' : 'alert-circle-outline'}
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
        {needsReview && onConfirmReview ? (
          <AnimatedPressable
            accessibilityRole="button"
            onPress={onConfirmReview}
            style={styles.reviewBtn}
            testID="confirm-pooling-review-button"
          >
            <AppText variant="captionBold" color={colors.brand.primary}>
              Review & Confirm Updated Quote
            </AppText>
          </AnimatedPressable>
        ) : null}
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
  reviewBtn: {
    marginTop: spacing.xs,
    alignSelf: 'flex-start',
  },
});
