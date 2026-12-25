import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { useAppTheme } from '@/hooks/useAppTheme';
import { visualEffectTokens } from '@/theme';

export interface MaskedEdgeContainerProps {
  children: React.ReactNode;
  fadeColor?: string;
  fadeWidth?: number;
  showLeft?: boolean;
  showRight?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Applies soft left/right gradient edge masks over horizontal carousels,
 * filter chip strips, and date selectors without blocking touch input.
 */
export function MaskedEdgeContainer({
  children,
  fadeColor,
  fadeWidth = visualEffectTokens.maskedEdge.defaultFadeWidth,
  showLeft = true,
  showRight = true,
  style,
}: MaskedEdgeContainerProps) {
  const { palette } = useAppTheme();
  const baseColor = fadeColor ?? palette.background.primary;
  const transparentColor =
    baseColor.startsWith('#') && baseColor.length === 7
      ? `${baseColor}00`
      : 'rgba(255,255,255,0)';

  return (
    <View style={[styles.container, style]}>
      {children}
      {showLeft ? (
        <LinearGradient
          pointerEvents="none"
          colors={[baseColor, transparentColor]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={[styles.edge, styles.leftEdge, { width: fadeWidth }]}
        />
      ) : null}
      {showRight ? (
        <LinearGradient
          pointerEvents="none"
          colors={[transparentColor, baseColor]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={[styles.edge, styles.rightEdge, { width: fadeWidth }]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  edge: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    zIndex: 4,
  },
  leftEdge: {
    left: 0,
  },
  rightEdge: {
    right: 0,
  },
});
