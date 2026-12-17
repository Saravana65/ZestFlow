import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { colors, easings } from '@/theme';

export interface ZestFlowMascotProps {
  forceReducedMotion?: boolean;
}

/**
 * Original ZestFlow campus courier badge character wearing an orange ZestFlow
 * uniform cap & checking a wristwatch inside the clock ring.
 */
export function ZestFlowMascot({ forceReducedMotion = false }: ZestFlowMascotProps) {
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;
  const bobY = useSharedValue(0);

  useEffect(() => {
    if (reduced) {
      bobY.value = 0;
      return;
    }
    bobY.value = withRepeat(
      withSequence(
        withTiming(-2.5, { duration: 700, easing: easings.easeInOut }),
        withTiming(0, { duration: 700, easing: easings.easeInOut }),
      ),
      -1,
      false,
    );
  }, [bobY, reduced]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: bobY.value }],
  }));

  return (
    <Animated.View style={[styles.wrap, animStyle]} testID="zestflow-mascot">
      <View style={styles.cap} />
      <View style={styles.torso}>
        <Ionicons name="bicycle" size={20} color={colors.text.inverse} />
      </View>
      <View style={styles.watchBadge}>
        <Ionicons name="time" size={11} color={colors.brand.primary} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  cap: {
    width: 24,
    height: 7,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    backgroundColor: colors.brand.primaryDark,
    marginBottom: 1,
  },
  torso: {
    width: 34,
    height: 30,
    borderRadius: 12,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  watchBadge: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.brand.primary,
  },
});
