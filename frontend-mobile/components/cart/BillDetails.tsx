import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common';
import { CartBillBreakdown } from '@/models';
import { colors, radius, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface BillDetailsProps {
  bill: CartBillBreakdown;
}

export function BillDetails({ bill }: BillDetailsProps) {
  return (
    <View style={styles.card}>
      <AppText variant="title">Bill Details (Illustrative Demo)</AppText>

      <View style={styles.row}>
        <AppText variant="bodySmall" color={colors.text.secondary}>
          Item subtotal
        </AppText>
        <AppText variant="bodySmall">{formatINR(bill.itemSubtotal)}</AppText>
      </View>

      {bill.customizationTotal > 0 ? (
        <View style={styles.row}>
          <AppText variant="bodySmall" color={colors.text.secondary}>
            Customizations & add-ons
          </AppText>
          <AppText variant="bodySmall">{formatINR(bill.customizationTotal)}</AppText>
        </View>
      ) : null}

      <View style={styles.row}>
        <AppText variant="bodySmall" color={colors.text.secondary}>
          Packaging charge (demo)
        </AppText>
        <AppText variant="bodySmall">{formatINR(bill.packagingCharge)}</AppText>
      </View>

      <View style={styles.row}>
        <AppText variant="bodySmall" color={colors.text.secondary}>
          Estimated delivery charge (demo)
        </AppText>
        <AppText variant="bodySmall">{formatINR(bill.deliveryCharge)}</AppText>
      </View>

      <View style={styles.row}>
        <AppText variant="bodySmall" color={colors.text.secondary}>
          Platform fee (demo)
        </AppText>
        <AppText variant="bodySmall">{formatINR(bill.platformFee)}</AppText>
      </View>

      <View style={styles.row}>
        <AppText variant="bodySmall" color={colors.text.secondary}>
          Illustrative taxes (5% demo)
        </AppText>
        <AppText variant="bodySmall">{formatINR(bill.illustrativeTax)}</AppText>
      </View>

      {bill.couponDiscount > 0 ? (
        <View style={styles.row}>
          <AppText variant="bodySmall" color={colors.status.successDark}>
            Coupon discount
          </AppText>
          <AppText variant="bodySmall" color={colors.status.successDark}>
            -{formatINR(bill.couponDiscount)}
          </AppText>
        </View>
      ) : null}

      <View style={styles.divider} />

      <View style={styles.row}>
        <AppText variant="title">Total Payable</AppText>
        <AppText variant="title">{formatINR(bill.totalPayable)}</AppText>
      </View>

      <AppText variant="caption" color={colors.text.tertiary}>
        All fees, taxes, and discounts are illustrative prototype calculations only.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.background.primary,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: spacing.base,
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border.subtle,
    marginVertical: spacing.xs,
  },
});
