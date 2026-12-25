import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { OrderTrackingEvent } from '@/models';
import { colors, radius, shadows, spacing } from '@/theme';
import { formatISTTimeLabel } from '@/utils';

export interface OrderProgressTimelineProps {
  events: OrderTrackingEvent[];
}

export function OrderProgressTimeline({ events }: OrderProgressTimelineProps) {
  return (
    <View style={styles.card} testID="order-progress-timeline">
      <AppText variant="subtitle">Order Progress</AppText>
      <View style={styles.list}>
        {events.map((evt, index) => {
          const isLast = index === events.length - 1;
          return (
            <View key={evt.id} style={styles.row}>
              <View style={styles.rail}>
                <View
                  style={[
                    styles.dot,
                    evt.isCompleted
                      ? styles.dotDone
                      : evt.isCurrent
                        ? styles.dotCurrent
                        : styles.dotPending,
                  ]}
                >
                  {evt.isCompleted ? (
                    <Ionicons name="checkmark" size={11} color={colors.text.inverse} />
                  ) : null}
                </View>
                {!isLast ? (
                  <View
                    style={[
                      styles.line,
                      evt.isCompleted ? styles.lineDone : styles.linePending,
                    ]}
                  />
                ) : null}
              </View>

              <View style={styles.content}>
                <View style={styles.titleRow}>
                  <AppText
                    variant={evt.isCompleted || evt.isCurrent ? 'bodyMedium' : 'bodySmall'}
                    color={
                      evt.isCompleted || evt.isCurrent
                        ? colors.text.primary
                        : colors.text.tertiary
                    }
                  >
                    {evt.title}
                  </AppText>
                  {evt.timestampIso ? (
                    <AppText variant="caption" color={colors.text.tertiary}>
                      {formatISTTimeLabel(Date.parse(evt.timestampIso))}
                    </AppText>
                  ) : null}
                </View>
                <AppText variant="caption" color={colors.text.secondary}>
                  {evt.description}
                </AppText>
              </View>
            </View>
          );
        })}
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
  list: {
    gap: 2,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  rail: {
    alignItems: 'center',
    width: 20,
  },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotDone: {
    backgroundColor: colors.status.success,
  },
  dotCurrent: {
    backgroundColor: colors.brand.primary,
  },
  dotPending: {
    backgroundColor: colors.border.default,
  },
  line: {
    width: 2,
    flex: 1,
    minHeight: 18,
    marginVertical: 2,
  },
  lineDone: {
    backgroundColor: colors.status.success,
  },
  linePending: {
    backgroundColor: colors.border.subtle,
  },
  content: {
    flex: 1,
    paddingBottom: spacing.md,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
