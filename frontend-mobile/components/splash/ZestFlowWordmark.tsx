import React from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  SharedValue,
  interpolate,
  useAnimatedStyle,
} from 'react-native-reanimated';

import { AppText } from '@/components/common/AppText';
import { colors } from '@/theme';

export interface ZestFlowWordmarkProps {
  wordmarkProgress: SharedValue<number>;
  reducedMotion?: boolean;
}

export function ZestFlowWordmark({
  wordmarkProgress,
  reducedMotion = false,
}: ZestFlowWordmarkProps) {
  const animStyle = useAnimatedStyle(() => {
    if (reducedMotion) {
      return { opacity: 1, transform: [{ translateX: 0 }] };
    }
    return {
      opacity: wordmarkProgress.value,
      transform: [{ translateX: interpolate(wordmarkProgress.value, [0, 1], [-12, 0]) }],
    };
  });

  return (
    <Animated.View style={[styles.wrap, animStyle]} testID="zestflow-wordmark">
      <AppText variant="h1" color={colors.text.inverse} style={styles.text}>
        estFlow
      </AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
    justifyContent: 'center',
  },
  text: {
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.6,
  },
});
