import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  SharedValue,
  interpolate,
  useAnimatedStyle,
} from 'react-native-reanimated';

import { BlueScribble } from '@/components/motion/BlueScribble';

export interface BrandRevealOverlayProps {
  sweepProgress: SharedValue<number>;
  reducedMotion?: boolean;
}

export function BrandRevealOverlay({
  sweepProgress,
  reducedMotion = false,
}: BrandRevealOverlayProps) {
  const ringStyle = useAnimatedStyle(() => {
    if (reducedMotion) return { opacity: 0.16, transform: [{ scale: 1 }] };
    return {
      opacity: interpolate(sweepProgress.value, [0, 1], [0.06, 0.2]),
      transform: [{ scale: interpolate(sweepProgress.value, [0, 1], [0.85, 1.08]) }],
    };
  });

  const scribbleStyle = useAnimatedStyle(() => {
    if (reducedMotion) return { opacity: 1 };
    return {
      opacity: sweepProgress.value,
      transform: [{ translateY: interpolate(sweepProgress.value, [0, 1], [6, 0]) }],
    };
  });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Animated.View style={[styles.concentricRing, ringStyle]} />
      <Animated.View style={[styles.scribbleBadge, scribbleStyle]}>
        <BlueScribble variant="underline" width={92} height={10} color="#DDE9FF" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  concentricRing: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 22,
    borderColor: '#FFFFFF',
    alignSelf: 'center',
    top: '34%',
  },
  scribbleBadge: {
    position: 'absolute',
    alignSelf: 'center',
    top: '55%',
  },
});
