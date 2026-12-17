import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { useAppTheme } from '@/hooks/useAppTheme';
import { getConcentricRadius, radius, spacing } from '@/theme';

export type ColourStackTone = 'campus' | 'timely' | 'pulse' | 'student' | 'warm';

export interface ColourStackCardProps {
  tone?: ColourStackTone;
  outerRadius?: number;
  inset?: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Multi-layered surface + accent stripe + concentric inner content card
 * used for Campus Pooling, Timely Ordering, Live-Pulse, and Student Meals.
 */
export function ColourStackCard({
  tone = 'warm',
  outerRadius = radius.xl,
  inset = 4,
  children,
  style,
  contentStyle,
  testID,
}: ColourStackCardProps) {
  const { palette, gradients, getCardDepthStyle } = useAppTheme();
  const innerRadius = getConcentricRadius(outerRadius, inset);

  const accentColors: readonly [string, string, ...string[]] =
    tone === 'campus'
      ? gradients.campusPool
      : tone === 'timely'
        ? gradients.timelyOrder
        : tone === 'pulse'
          ? gradients.livePulse
          : tone === 'student'
            ? gradients.studentSavings
            : gradients.heroWarm;

  return (
    <View
      testID={testID}
      style={[
        styles.outerStack,
        getCardDepthStyle('card'),
        {
          borderRadius: outerRadius,
          backgroundColor: palette.surface.elevated,
          borderColor: palette.border.default,
        },
        style,
      ]}
    >
      <LinearGradient
        colors={accentColors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[
          styles.accentBar,
          {
            borderTopLeftRadius: outerRadius,
            borderTopRightRadius: outerRadius,
          },
        ]}
      />
      <View
        style={[
          styles.innerBody,
          {
            borderRadius: innerRadius,
            backgroundColor: palette.surface.card,
          },
          contentStyle,
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerStack: {
    overflow: 'hidden',
    padding: 4,
  },
  accentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
  },
  innerBody: {
    padding: spacing.md,
    marginTop: 2,
  },
});
