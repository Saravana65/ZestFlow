import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import { DeliverySlot } from '@/models';
import { colors, radius, spacing } from '@/theme';

export interface DeliveryTimeSlotSelectorProps {
  slots: DeliverySlot[];
  selectedSlotId: string | null;
  onSelectSlot: (slot: DeliverySlot) => void;
}

export function DeliveryTimeSlotSelector({
  slots,
  selectedSlotId,
  onSelectSlot,
}: DeliveryTimeSlotSelectorProps) {
  const { selection } = useHaptics();

  return (
    <View style={styles.wrapper} testID="delivery-time-slot-selector">
      <AppText variant="captionBold" color={colors.text.secondary}>
        SELECT DELIVERY TIME (15-MIN SLOTS)
      </AppText>
      <View style={styles.grid}>
        {slots.map((slot) => {
          const isSelected = slot.slotId === selectedSlotId;
          return (
            <AnimatedPressable
              key={slot.slotId}
              accessibilityRole="button"
              accessibilityLabel={`${slot.displayLabel}, ${slot.available ? 'available' : 'unavailable'}`}
              accessibilityState={{
                selected: isSelected,
                disabled: !slot.available,
              }}
              disabled={!slot.available}
              onPress={() => {
                if (!slot.available) return;
                selection();
                onSelectSlot(slot);
              }}
              style={[
                styles.slotPill,
                isSelected && styles.slotPillSelected,
                !slot.available && styles.slotPillDisabled,
              ]}
              testID={`schedule-slot-${slot.slotId}`}
            >
              <View style={styles.slotTop}>
                <AppText
                  variant="captionBold"
                  color={
                    !slot.available
                      ? colors.text.muted
                      : isSelected
                        ? colors.brand.primaryDark
                        : colors.text.primary
                  }
                >
                  {slot.displayLabel}
                </AppText>
                {!slot.available ? (
                  <Ionicons name="lock-closed-outline" size={11} color={colors.text.muted} />
                ) : isSelected ? (
                  <Ionicons name="checkmark-circle" size={13} color={colors.brand.primary} />
                ) : null}
              </View>
              <AppText
                variant="overline"
                color={!slot.available ? colors.text.muted : colors.text.tertiary}
              >
                {slot.available ? 'Open' : 'Unavailable'}
              </AppText>
            </AnimatedPressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  slotPill: {
    width: '31%',
    minHeight: 48,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.background.primary,
    justifyContent: 'center',
    gap: 2,
  },
  slotPillSelected: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.brand.primaryTint,
  },
  slotPillDisabled: {
    backgroundColor: colors.surface.muted,
    borderStyle: 'dashed',
  },
  slotTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 2,
  },
});
