import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { BlueScribble } from './BlueScribble';
import { useAppTheme } from '@/hooks/useAppTheme';
import { colors, getConcentricRadius, gradients, radius, spacing } from '@/theme';

export interface LogoCoverProps {
  title?: string;
  subtitle?: string;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Original ZestFlow prototype cover composition for Splash, Promo Headers,
 * About screen, and Motion Lab. Uses concentric radii and Blue Scribble accents.
 */
export function LogoCover({
  title = 'ZestFlow',
  subtitle = 'Campus Food Logistics Prototype',
  compact = false,
  style,
}: LogoCoverProps) {
  const { palette } = useAppTheme();
  const outerR = compact ? radius.lg : radius.xl;
  const innerR = getConcentricRadius(outerR, 12);

  return (
    <LinearGradient
      colors={gradients.logoCover}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.cover,
        compact ? styles.coverCompact : styles.coverFull,
        { borderRadius: outerR, borderColor: palette.border.accent },
        style,
      ]}
    >
      <View style={styles.decorRing} pointerEvents="none" />
      <View style={styles.row}>
        <View
          style={[
            styles.emblem,
            {
              borderRadius: innerR,
              width: compact ? 44 : 56,
              height: compact ? 44 : 56,
            },
          ]}
        >
          <Ionicons
            name="flash"
            size={compact ? 22 : 28}
            color={colors.brand.primary}
          />
        </View>
        <View style={styles.textCol}>
          <View style={styles.titleRow}>
            <AppText
              variant={compact ? 'h3' : 'h1'}
              color={colors.text.inverse}
            >
              {title}
            </AppText>
            <BlueScribble variant="sparkle" color="#DDE9FF" />
          </View>
          <AppText variant="caption" color="rgba(255,255,255,0.9)">
            {subtitle}
          </AppText>
        </View>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  cover: {
    overflow: 'hidden',
    borderWidth: 1,
    position: 'relative',
  },
  coverFull: {
    padding: spacing.lg,
  },
  coverCompact: {
    padding: spacing.md,
  },
  decorRing: {
    position: 'absolute',
    right: -28,
    top: -28,
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 14,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  emblem: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
});
