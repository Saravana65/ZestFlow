import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/common/AppText';
import { AnimatedNumber, MorphButtonState, MorphingProgressButton } from '@/components/motion';
import { useResponsive } from '@/hooks';
import { CheckoutStatus, DemoPaymentMethod } from '@/models';
import { colors, shadows, spacing } from '@/theme';
import { formatINR } from '@/utils';

export interface PlaceOrderBarProps {
  totalPayable: number;
  paymentMethod: DemoPaymentMethod | null;
  checkoutStatus: CheckoutStatus;
  disabled?: boolean;
  connected?: boolean;
  onPlaceOrder: () => void;
}

export function PlaceOrderBar({
  totalPayable,
  paymentMethod,
  checkoutStatus,
  disabled = false,
  connected = false,
  onPlaceOrder,
}: PlaceOrderBarProps) {
  const insets = useSafeAreaInsets();
  const { isWide, contentMaxWidth } = useResponsive();

  const isBusy =
    checkoutStatus === 'validating' ||
    checkoutStatus === 'processing_payment' ||
    checkoutStatus === 'creating_order';

  const morphState: MorphButtonState = disabled
    ? 'disabled'
    : isBusy
      ? 'processing'
      : checkoutStatus === 'completed'
        ? 'success'
        : checkoutStatus === 'failed'
          ? 'failure'
          : 'idle';

  const processingLabel =
    checkoutStatus === 'processing_payment'
      ? connected
        ? 'Processing Payment...'
        : 'Simulating Payment...'
      : connected
        ? 'Placing Order...'
        : 'Placing Demo Order...';

  return (
    <View
      style={[
        styles.wrapper,
        { paddingBottom: Math.max(insets.bottom, spacing.md) },
      ]}
      testID="place-order-bar"
    >
      <View
        style={[
          styles.inner,
          isWide ? { maxWidth: contentMaxWidth, width: '100%', alignSelf: 'center' } : undefined,
        ]}
      >
        <View style={styles.metaColumn}>
          <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
            {paymentMethod ? paymentMethod.title : 'No payment selected'}
          </AppText>
          <AnimatedNumber
            value={totalPayable}
            formatter={formatINR}
            variant="title"
            testID="checkout-payable-total"
          />
        </View>

        <View style={styles.buttonSlot}>
          <MorphingProgressButton
            label={`${connected ? 'Place Order' : 'Place Demo Order'} • ${formatINR(totalPayable)}`}
            processingLabel={processingLabel}
            successLabel="Order Confirmed"
            failureLabel="Retry Demo Order"
            state={morphState}
            onPress={onPlaceOrder}
            testID="place-order-button"
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    backgroundColor: colors.background.primary,
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
    ...shadows.lg,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    width: '100%',
  },
  metaColumn: {
    flex: 0.7,
    gap: 2,
  },
  buttonSlot: {
    flex: 1.3,
  },
});
