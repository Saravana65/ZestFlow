import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { colors, radius, spacing } from '@/theme';

export type BadgeKind =
  | 'SALE'
  | 'BESTSELLER'
  | 'SPECIAL_OFFER'
  | 'STUDENT_PICK'
  | 'VALUE_MEAL';

export interface BadgePillProps {
  kind: BadgeKind;
  label?: string;
}

const BADGE_CONFIG: Record<BadgeKind, { defaultLabel: string; bg: string; fg: string }> = {
  SALE: {
    defaultLabel: 'SALE',
    bg: colors.status.errorBg,
    fg: colors.status.error,
  },
  BESTSELLER: {
    defaultLabel: 'BESTSELLER',
    bg: colors.brand.primaryTint,
    fg: colors.brand.primaryDark,
  },
  SPECIAL_OFFER: {
    defaultLabel: 'SPECIAL OFFER',
    bg: colors.status.infoBg,
    fg: colors.brand.accentBlue,
  },
  STUDENT_PICK: {
    defaultLabel: 'STUDENT PICK',
    bg: colors.status.successBg,
    fg: colors.status.successDark,
  },
  VALUE_MEAL: {
    defaultLabel: 'VALUE MEAL',
    bg: colors.brand.goldTint,
    fg: colors.brand.gold,
  },
};

export function BadgePill({ kind, label }: BadgePillProps) {
  const cfg = BADGE_CONFIG[kind];
  return (
    <View style={[styles.pill, { backgroundColor: cfg.bg }]}>
      <AppText variant="badge" color={cfg.fg}>
        {label ?? cfg.defaultLabel}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.xs,
    alignSelf: 'flex-start',
  },
});
