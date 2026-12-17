import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { AppText } from '@/components/common/AppText';
import { BottomSheet } from '@/components/feedback/BottomSheet';
import { useHaptics } from '@/hooks';
import {
  CampusLocation,
  CustomizedCartItem,
  DeliveryModeType,
  DeliverySlot,
  LunchBreakPreset,
  Restaurant,
} from '@/models';
import { demoSchedulingService } from '@/services';
import { useOrderStore } from '@/stores';
import { colors, radius, spacing } from '@/theme';
import {
  getISTCalendarDates,
  istDateTimeToEpochMs,
  parseDateKey,
  SchedulingClock,
  systemSchedulingClock,
} from '@/utils';

import { DeliveryDateSelector } from './DeliveryDateSelector';
import { DeliveryTimeSlotSelector } from './DeliveryTimeSlotSelector';
import { StudentLunchBreakCard } from './StudentLunchBreakCard';

export interface ScheduleDeliverySheetProps {
  visible: boolean;
  restaurant: Restaurant | null;
  items: CustomizedCartItem[];
  deliveryLocation: CampusLocation | null;
  deliveryMode: DeliveryModeType;
  initialDateKey: string | null;
  initialSlotId: string | null;
  initialPresetId: string | null;
  clock?: SchedulingClock;
  onConfirm: (selection: {
    dateKey: string;
    slotId: string;
    requestedDeliveryIso: string;
    lunchBreakPresetId: string | null;
  }) => void;
  onClose: () => void;
}

export function ScheduleDeliverySheet({
  visible,
  restaurant,
  items,
  deliveryLocation,
  deliveryMode,
  initialDateKey,
  initialSlotId,
  initialPresetId,
  clock = systemSchedulingClock,
  onConfirm,
  onClose,
}: ScheduleDeliverySheetProps) {
  const { success } = useHaptics();
  const orders = useOrderStore((s) => s.orders);

  const nowMs = clock.nowMs();
  const dateOptions = useMemo(() => getISTCalendarDates(nowMs, 7), [nowMs]);

  const [selectedDateKey, setSelectedDateKey] = useState<string>(
    initialDateKey ?? dateOptions[0].dateKey,
  );
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(initialSlotId);
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(
    initialPresetId,
  );
  const [presetFeedback, setPresetFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setSelectedDateKey(initialDateKey ?? dateOptions[0].dateKey);
      setSelectedSlotId(initialSlotId);
      setSelectedPresetId(initialPresetId);
      setPresetFeedback(null);
    }
  }, [dateOptions, initialDateKey, initialPresetId, initialSlotId, visible]);

  const bookedCountsBySlotId = useMemo(() => {
    if (!restaurant) return {};
    const counts: Record<string, number> = {};
    for (const order of orders) {
      if (
        order.restaurantId === restaurant.id &&
        order.status !== 'CANCELLED' &&
        order.schedulingQuoteSnapshot?.slotId
      ) {
        const sid = order.schedulingQuoteSnapshot.slotId;
        counts[sid] = (counts[sid] ?? 0) + 1;
      }
    }
    return counts;
  }, [orders, restaurant]);

  const slots: DeliverySlot[] = useMemo(() => {
    if (!restaurant || !deliveryLocation || items.length === 0) return [];
    return demoSchedulingService.generateDeliverySlots({
      restaurant,
      items,
      deliveryLocation,
      deliveryMode,
      dateKey: selectedDateKey,
      clock,
      bookedCountsBySlotId,
    });
  }, [
    bookedCountsBySlotId,
    clock,
    deliveryLocation,
    deliveryMode,
    items,
    restaurant,
    selectedDateKey,
  ]);

  const selectedSlot = useMemo(
    () => slots.find((s) => s.slotId === selectedSlotId) ?? null,
    [selectedSlotId, slots],
  );

  const handleSelectPreset = (preset: LunchBreakPreset) => {
    setSelectedPresetId(preset.id);
    setPresetFeedback(null);

    const parsed = parseDateKey(selectedDateKey);
    if (!parsed) return;

    const targetMs = istDateTimeToEpochMs(
      parsed.year,
      parsed.month,
      parsed.day,
      preset.hour,
      preset.minute,
    );
    const matching = slots.find(
      (s) => Math.abs(Date.parse(s.requestedArrivalIso) - targetMs) < 60 * 1000,
    );

    if (matching && matching.available) {
      setSelectedSlotId(matching.slotId);
      return;
    }

    const firstAvailable = slots.find((s) => s.available);
    setPresetFeedback(
      matching
        ? `${preset.label} (${preset.subtitle}) is unavailable: ${matching.eligibilityReason}${firstAvailable ? ` Suggested: ${firstAvailable.displayLabel}.` : ''}`
        : `${preset.label} is outside available slots.`,
    );
    if (firstAvailable) {
      setSelectedSlotId(firstAvailable.slotId);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Schedule Delivery"
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={styles.content}
      >
        {deliveryLocation ? (
          <AppText variant="caption" color={colors.text.secondary}>
            Delivering to {deliveryLocation.label} • Demonstration slots
          </AppText>
        ) : null}

        <DeliveryDateSelector
          dates={dateOptions}
          selectedDateKey={selectedDateKey}
          onSelectDate={(key) => {
            setSelectedDateKey(key);
            setSelectedSlotId(null);
            setPresetFeedback(null);
          }}
        />

        <StudentLunchBreakCard
          selectedPresetId={selectedPresetId}
          onSelectPreset={handleSelectPreset}
        />

        {presetFeedback ? (
          <View style={styles.feedbackBox} testID="lunch-preset-feedback">
            <AppText variant="caption" color={colors.brand.gold}>
              {presetFeedback}
            </AppText>
          </View>
        ) : null}

        {slots.length > 0 && slots.every((s) => !s.available) ? (
          <View style={styles.feedbackBox} testID="schedule-no-slots-reason">
            <AppText variant="caption" color={colors.brand.gold}>
              {slots[slots.length - 1]?.eligibilityReason ??
                'No slots available for this date. Try Tomorrow or switch to Standard delivery.'}
            </AppText>
          </View>
        ) : null}

        <DeliveryTimeSlotSelector
          slots={slots}
          selectedSlotId={selectedSlotId}
          onSelectSlot={(slot) => {
            setSelectedSlotId(slot.slotId);
            setSelectedPresetId(null);
            setPresetFeedback(null);
          }}
        />

        {selectedSlot && selectedSlot.available ? (
          <View style={styles.previewBox} testID="schedule-window-preview">
            <AppText variant="captionBold" color={colors.status.successDark}>
              Estimated arrival: {selectedSlot.arrivalWindow.label}
            </AppText>
            <AppText variant="caption" color={colors.text.secondary}>
              Requested delivery: {selectedSlot.displayLabel} (Demo estimate)
            </AppText>
          </View>
        ) : null}

        <AppButton
          label="Confirm Delivery Time"
          fullWidth
          disabled={!selectedSlot || !selectedSlot.available}
          onPress={() => {
            if (!selectedSlot || !selectedSlot.available) return;
            success();
            onConfirm({
              dateKey: selectedDateKey,
              slotId: selectedSlot.slotId,
              requestedDeliveryIso: selectedSlot.requestedArrivalIso,
              lunchBreakPresetId: selectedPresetId,
            });
          }}
        />
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  scroll: {
    maxHeight: 480,
  },
  content: {
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  feedbackBox: {
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.brand.goldTint,
    borderWidth: 1,
    borderColor: colors.brand.gold,
  },
  previewBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.status.successBg,
    borderWidth: 1,
    borderColor: colors.status.success,
    gap: 2,
  },
});
