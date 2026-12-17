import React, { useEffect } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { easings, visualEffectTokens } from '@/theme';

export type BlueScribbleVariant = 'underline' | 'circle' | 'arrow' | 'sparkle';

export interface BlueScribbleProps {
  variant?: BlueScribbleVariant;
  width?: number;
  height?: number;
  color?: string;
  animateOnMount?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Original hand-drawn-inspired blue vector-style accent primitives
 * (#3975F5 / #76A4FF / #2454C6) rendered with lightweight cross-platform Views.
 */
export function BlueScribble({
  variant = 'underline',
  width = 84,
  height = 14,
  color = visualEffectTokens.blueScribble.primaryColor,
  animateOnMount = true,
  style,
}: BlueScribbleProps) {
  const reduced = useEffectiveReducedMotion();
  const progress = useSharedValue(animateOnMount && !reduced ? 0 : 1);

  useEffect(() => {
    if (!animateOnMount || reduced) {
      progress.value = 1;
      return;
    }
    progress.value = withTiming(1, {
      duration: 360,
      easing: easings.decelerate,
    });
  }, [animateOnMount, progress, reduced]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scaleX: variant === 'underline' ? 0.35 + progress.value * 0.65 : 1 }],
  }));

  if (variant === 'circle') {
    return (
      <Animated.View
        pointerEvents="none"
        style={[
          styles.circleOuter,
          {
            width,
            height: height || width * 0.55,
            borderColor: color,
          },
          animStyle,
          style,
        ]}
      />
    );
  }

  if (variant === 'arrow') {
    return (
      <Animated.View pointerEvents="none" style={[styles.arrowWrap, animStyle, style]}>
        <View style={[styles.arrowShaft, { width: width * 0.72, backgroundColor: color }]} />
        <View style={[styles.arrowHead, { borderColor: color }]} />
      </Animated.View>
    );
  }

  if (variant === 'sparkle') {
    return (
      <Animated.View pointerEvents="none" style={[styles.sparkleWrap, animStyle, style]}>
        <View style={[styles.sparkleBarV, { backgroundColor: color }]} />
        <View style={[styles.sparkleBarH, { backgroundColor: visualEffectTokens.blueScribble.highlightColor }]} />
      </Animated.View>
    );
  }

  return (
    <Animated.View pointerEvents="none" style={[{ width, height }, styles.underlineWrap, animStyle, style]}>
      <View style={[styles.underlinePrimary, { borderColor: color }]} />
      <View
        style={[
          styles.underlineSecondary,
          { borderColor: visualEffectTokens.blueScribble.highlightColor },
        ]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  underlineWrap: {
    justifyContent: 'center',
    position: 'relative',
  },
  underlinePrimary: {
    height: 8,
    borderTopWidth: 2.5,
    borderRadius: 999,
    transform: [{ rotate: '-1.5deg' }],
  },
  underlineSecondary: {
    position: 'absolute',
    left: 6,
    right: 10,
    bottom: 1,
    height: 5,
    borderTopWidth: 1.5,
    borderRadius: 999,
    transform: [{ rotate: '1deg' }],
    opacity: 0.75,
  },
  circleOuter: {
    borderWidth: 2,
    borderRadius: 999,
    transform: [{ rotate: '-4deg' }],
  },
  arrowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  arrowShaft: {
    height: 2.5,
    borderRadius: 999,
    transform: [{ rotate: '-3deg' }],
  },
  arrowHead: {
    width: 8,
    height: 8,
    borderTopWidth: 2.5,
    borderRightWidth: 2.5,
    transform: [{ rotate: '45deg' }, { translateX: -4 }],
  },
  sparkleWrap: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sparkleBarV: {
    position: 'absolute',
    width: 2.5,
    height: 14,
    borderRadius: 999,
    transform: [{ rotate: '10deg' }],
  },
  sparkleBarH: {
    position: 'absolute',
    width: 14,
    height: 2.5,
    borderRadius: 999,
    transform: [{ rotate: '-8deg' }],
  },
});
