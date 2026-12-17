import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import { colors, radius, spacing } from '@/theme';
import { SchedulingDateOption } from '@/utils';

export interface DeliveryDateSelectorProps {
  dates: SchedulingDateOption[];
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
}

export function DeliveryDateSelector({
  dates,
  selectedDateKey,
  onSelectDate,
}: DeliveryDateSelectorProps) {
  const { selection } = useHaptics();

  return (
    <View style={styles.wrapper} testID="delivery-date-selector">
      <AppText variant="captionBold" color={colors.text.secondary}>
        SELECT DATE (ASIA/KOLKATA)
      </AppText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {dates.map((opt) => {
          const active = opt.dateKey === selectedDateKey;
          return (
            <AnimatedPressable
              key={opt.dateKey}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                selection();
                onSelectDate(opt.dateKey);
              }}
              style={[styles.pill, active && styles.pillActive]}
              testID={`schedule-date-${opt.dateKey}`}
            >
              <AppText
                variant="captionBold"
                color={active ? colors.brand.primaryDark : colors.text.primary}
              >
                {opt.label}
              </AppText>
              <AppText
                variant="badge"
                color={active ? colors.brand.primary : colors.text.tertiary}
              >
                {opt.shortDateLabel}
              </AppText>
            </AnimatedPressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs,
  },
  row: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  pill: {
    minWidth: 82,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.background.primary,
    alignItems: 'center',
    gap: 2,
  },
  pillActive: {
    borderColor: colors.brand.primary,
    backgroundColor: colors.brand.primaryTint,
  },
});
