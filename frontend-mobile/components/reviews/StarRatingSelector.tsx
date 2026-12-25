import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import { colors, spacing } from '@/theme';

const RATING_LABELS: Record<number, string> = {
  1: 'Very poor',
  2: 'Poor',
  3: 'Average',
  4: 'Good',
  5: 'Excellent',
};

export interface StarRatingSelectorProps {
  value: number | null;
  onChange: (rating: number) => void;
  size?: number;
  label?: string;
  testIDPrefix?: string;
}

export function StarRatingSelector({
  value,
  onChange,
  size = 28,
  label,
  testIDPrefix = 'star',
}: StarRatingSelectorProps) {
  const { selection } = useHaptics();

  return (
    <View style={styles.container}>
      {label ? (
        <AppText variant="captionBold" color={colors.text.secondary}>
          {label}
        </AppText>
      ) : null}
      <View style={styles.row}>
        {[1, 2, 3, 4, 5].map((star) => {
          const active = value !== null && star <= value;
          return (
            <AnimatedPressable
              key={star}
              accessibilityRole="button"
              accessibilityLabel={`${star} ${star === 1 ? 'star' : 'stars'}: ${RATING_LABELS[star]}`}
              accessibilityState={{ selected: value === star }}
              onPress={() => {
                selection();
                onChange(star);
              }}
              style={styles.starBtn}
              testID={`${testIDPrefix}-${star}`}
            >
              <Ionicons
                name={active ? 'star' : 'star-outline'}
                size={size}
                color={active ? colors.brand.primary : colors.border.strong}
              />
            </AnimatedPressable>
          );
        })}
        {value ? (
          <AppText variant="captionBold" color={colors.brand.primaryDark} style={styles.desc}>
            {RATING_LABELS[value]}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  starBtn: {
    padding: 4,
    minWidth: 36,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  desc: {
    marginLeft: spacing.xs,
  },
});
