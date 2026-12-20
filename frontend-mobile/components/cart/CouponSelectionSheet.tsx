import React, { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { AppButton, AppText } from '@/components/common';
import { BadgePill } from '@/components/common/BadgePill';
import { BottomSheet } from '@/components/feedback';
import { DemoCoupon } from '@/models';
import {
  getAvailableDemoCoupons,
  getCouponByCode,
  validateCouponForCart,
} from '@/services';
import { colors, radius, spacing, typographyVariants } from '@/theme';
import { formatINR } from '@/utils';

export interface CouponSelectionSheetProps {
  visible: boolean;
  subtotal: number;
  restaurantId: string | null;
  appliedCoupon: DemoCoupon | null;
  coupons?: DemoCoupon[];
  onClose: () => void;
  onApplyCoupon: (coupon: DemoCoupon) => void;
}

export function CouponSelectionSheet({
  visible,
  subtotal,
  restaurantId,
  appliedCoupon,
  coupons: customCoupons,
  onClose,
  onApplyCoupon,
}: CouponSelectionSheetProps) {
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const coupons = customCoupons ?? getAvailableDemoCoupons();
  const bestCouponId = coupons.reduce<{ id: string | null; savings: number }>(
    (best, c) => {
      const res = validateCouponForCart(c, subtotal, restaurantId);
      if (res.valid && res.discountRupees > best.savings) {
        return { id: c.id, savings: res.discountRupees };
      }
      return best;
    },
    { id: null, savings: 0 },
  ).id;

  const handleManualApply = () => {
    const normalizedCode = codeInput.trim().toUpperCase();
    const match =
      coupons.find((c) => c.code.toUpperCase() === normalizedCode) ??
      (customCoupons ? undefined : getCouponByCode(codeInput));
    if (!match) {
      setCodeError('Coupon code not found in demonstration offers.');
      return;
    }
    const check = validateCouponForCart(match, subtotal, restaurantId);
    if (!check.valid) {
      setCodeError(check.reason ?? 'Coupon is not eligible for current cart.');
      return;
    }
    setCodeError(null);
    setCodeInput('');
    onApplyCoupon(match);
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Demo Coupons">
      <View style={styles.inputRow}>
        <TextInput
          value={codeInput}
          onChangeText={(t) => {
            setCodeInput(t);
            setCodeError(null);
          }}
          placeholder="Enter demo code (e.g. CAMPUS50)"
          placeholderTextColor={colors.text.tertiary}
          autoCapitalize="characters"
          style={[typographyVariants.body, styles.input]}
        />
        <AppButton label="Apply" size="sm" onPress={handleManualApply} />
      </View>

      {codeError ? (
        <AppText variant="captionBold" color={colors.status.error}>
          {codeError}
        </AppText>
      ) : null}

      <ScrollView style={styles.listScroll} showsVerticalScrollIndicator={false}>
        <View style={styles.list}>
          {coupons.map((coupon) => {
            const check = validateCouponForCart(coupon, subtotal, restaurantId);
            const isApplied = appliedCoupon?.id === coupon.id;

            return (
              <View key={coupon.id} style={styles.couponBox}>
                <View style={styles.couponTop}>
                  <View style={styles.codeRow}>
                    <View style={styles.codePill}>
                      <AppText variant="captionBold" color={colors.brand.primary}>
                        {coupon.code}
                      </AppText>
                    </View>
                    {bestCouponId === coupon.id ? (
                      <BadgePill kind="SPECIAL_OFFER" label="BEST OFFER" />
                    ) : null}
                  </View>
                  <AppButton
                    label={isApplied ? 'Applied' : 'Apply'}
                    size="sm"
                    variant={isApplied ? 'secondary' : 'outline'}
                    disabled={!check.valid || isApplied}
                    onPress={() => {
                      onApplyCoupon(coupon);
                      onClose();
                    }}
                  />
                </View>

                <AppText variant="subtitle">{coupon.title}</AppText>
                <AppText variant="caption" color={colors.text.secondary}>
                  {coupon.description}
                </AppText>
                <AppText
                  variant="caption"
                  color={check.valid ? colors.status.successDark : colors.text.tertiary}
                >
                  {check.valid
                    ? `Estimated demo savings: ${formatINR(check.discountRupees)}`
                    : subtotal < coupon.minOrderAmount
                      ? `Add ${formatINR(coupon.minOrderAmount - subtotal)} more to unlock this offer.`
                      : check.reason ?? `Min order ${formatINR(coupon.minOrderAmount)}`}
                </AppText>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 40,
    color: colors.text.primary,
  },
  listScroll: {
    maxHeight: 320,
  },
  list: {
    gap: spacing.sm,
  },
  couponBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.muted,
    gap: spacing.xs,
  },
  couponTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  codePill: {
    backgroundColor: colors.brand.primaryTint,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.xs,
  },
});
