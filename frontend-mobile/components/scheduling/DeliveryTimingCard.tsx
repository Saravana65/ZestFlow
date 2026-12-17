import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import {
  AnimatedIconTransition,
  AnimatedSegmentedControl,
  StagedFocusContainer,
} from '@/components/motion';
import { useHaptics } from '@/hooks';
import { DeliveryTimingType, SchedulingQuote } from '@/models';
import { colors, radius, shadows, spacing } from '@/theme';
import { formatISTDateLabel, formatISTTimeLabel } from '@/utils';

export interface DeliveryTimingCardProps {
  deliveryTiming: DeliveryTimingType;
  schedulingQuote: SchedulingQuote | null;
  requestedDeliveryIso: string | null;
  nowMs?: number;
  onSelectImmediate: () => void;
  onOpenScheduleSheet: () => void;
  onOpenInfo: () => void;
}

export function DeliveryTimingCard({
  deliveryTiming,
  schedulingQuote,
  requestedDeliveryIso,
  nowMs = Date.now(),
  onSelectImmediate,
  onOpenScheduleSheet,
  onOpenInfo,
}: DeliveryTimingCardProps) {
  const { selection, light } = useHaptics();

  const isImmediate = deliveryTiming === 'IMMEDIATE';
  const isScheduled = deliveryTiming === 'SCHEDULED';

  const scheduledSummary =
    schedulingQuote && schedulingQuote.eligibility === 'ELIGIBLE'
      ? `${formatISTDateLabel(schedulingQuote.dateKey, nowMs)}, ${formatISTTimeLabel(Date.parse(schedulingQuote.requestedDeliveryIso))} • Est. ${schedulingQuote.arrivalWindow.label}`
      : requestedDeliveryIso
        ? `Selected: ${formatISTTimeLabel(Date.parse(requestedDeliveryIso))}`
        : 'Choose a lunch break or 15-min delivery slot (up to 7 days)';

  return (
    <View style={styles.card} testID="delivery-timing-card">
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <AnimatedIconTransition
            active={isScheduled}
            activeName="calendar"
            inactiveName="flash"
            size={18}
            activeColor={colors.brand.primary}
            inactiveColor={colors.brand.primary}
          />
          <AppText variant="subtitle">Delivery Timing</AppText>
        </View>
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel="Learn how Timely Ordering works"
          hitSlop={8}
          onPress={() => {
            light();
            onOpenInfo();
          }}
          testID="timely-ordering-info-button"
        >
          <Ionicons name="information-circle-outline" size={20} color={colors.brand.primary} />
        </AnimatedPressable>
      </View>

      <AnimatedSegmentedControl
        options={[
          { key: 'IMMEDIATE', label: 'Deliver Now' },
          { key: 'SCHEDULED', label: 'Schedule Later' },
        ]}
        selectedKey={deliveryTiming}
        onSelect={(key) => {
          if (key === 'IMMEDIATE') {
            onSelectImmediate();
          } else {
            onOpenScheduleSheet();
          }
        }}
        testIDPrefix="delivery-timing-pill"
      />

      <View style={styles.list}>
        <AnimatedPressable
          accessibilityRole="radio"
          accessibilityState={{ selected: isImmediate }}
          onPress={() => {
            selection();
            onSelectImmediate();
          }}
          style={[styles.optionRow, isImmediate && styles.optionRowSelected]}
          testID="timing-option-immediate"
        >
          <Ionicons
            name={isImmediate ? 'radio-button-on' : 'radio-button-off'}
            size={20}
            color={isImmediate ? colors.brand.primary : colors.text.tertiary}
          />
          <View style={styles.optionText}>
            <AppText variant="bodyMedium">Deliver Now</AppText>
            <AppText variant="caption" color={colors.text.secondary}>
              Prepare and dispatch immediately
            </AppText>
          </View>
        </AnimatedPressable>

        <AnimatedPressable
          accessibilityRole="radio"
          accessibilityState={{ selected: isScheduled }}
          onPress={() => {
            selection();
            onOpenScheduleSheet();
          }}
          style={[styles.optionRow, isScheduled && styles.optionRowSelected]}
          testID="timing-option-scheduled"
        >
          <Ionicons
            name={isScheduled ? 'radio-button-on' : 'radio-button-off'}
            size={20}
            color={isScheduled ? colors.brand.primary : colors.text.tertiary}
          />
          <View style={styles.optionText}>
            <View style={styles.titleLine}>
              <AppText variant="bodyMedium">Schedule for Later</AppText>
              <View style={styles.badge}>
                <AppText variant="badge" color={colors.brand.primaryDark}>
                  Timely Ordering
                </AppText>
              </View>
            </View>
            <AppText variant="caption" color={colors.text.secondary} numberOfLines={2}>
              {scheduledSummary}
            </AppText>
          </View>
          <AppText variant="captionBold" color={colors.brand.primary}>
            {isScheduled && requestedDeliveryIso ? 'CHANGE' : 'PICK TIME'}
          </AppText>
        </AnimatedPressable>
      </View>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  list: {
    gap: spacing.sm,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.background.primary,
  },
  optionRowSelected: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.brand.primaryTint,
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  badge: {
    backgroundColor: colors.brand.primaryTintStrong,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
});
