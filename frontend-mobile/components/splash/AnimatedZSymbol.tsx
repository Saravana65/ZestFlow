import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  SharedValue,
  interpolate,
  useAnimatedStyle,
} from 'react-native-reanimated';

import { colors } from '@/theme';

export interface AnimatedZSymbolProps {
  revealProgress: SharedValue<number>;
  repositionProgress: SharedValue<number>;
  reducedMotion?: boolean;
}

/**
 * Continuous white "Z" glyph rendered via crisp geometric bars inside a clipped frame.
 * Reveals via clipping, then glides smoothly to the left of "estFlow".
 */
export function AnimatedZSymbol({
  revealProgress,
  repositionProgress,
  reducedMotion = false,
}: AnimatedZSymbolProps) {
  const containerStyle = useAnimatedStyle(() => {
    if (reducedMotion) {
      return { opacity: 1, transform: [{ translateX: 0 }, { scale: 1 }] };
    }
    const translateX = interpolate(repositionProgress.value, [0, 1], [46, 0]);
    const scale = interpolate(repositionProgress.value, [0, 1], [1.28, 1]);
    return {
      opacity: interpolate(revealProgress.value, [0, 0.25, 1], [0, 1, 1]),
      transform: [{ translateX }, { scale }],
    };
  });

  const clipStyle = useAnimatedStyle(() => {
    if (reducedMotion) return { opacity: 1 };
    return {
      opacity: revealProgress.value,
      transform: [{ scaleY: interpolate(revealProgress.value, [0, 1], [0.25, 1]) }],
    };
  });

  return (
    <Animated.View style={[styles.wrap, containerStyle]} testID="animated-z-symbol">
      <Animated.View style={[styles.clipBox, clipStyle]}>
        <View style={styles.topBar} />
        <View style={styles.diagonal} />
        <View style={styles.bottomBar} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 34,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clipBox: {
    width: 30,
    height: 34,
    position: 'relative',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  topBar: {
    height: 6,
    width: '100%',
    borderRadius: 3,
    backgroundColor: colors.text.inverse,
  },
  diagonal: {
    position: 'absolute',
    left: -3,
    right: -3,
    top: 14,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.text.inverse,
    transform: [{ rotate: '-46deg' }],
  },
  bottomBar: {
    height: 6,
    width: '100%',
    borderRadius: 3,
    backgroundColor: colors.text.inverse,
  },
});
