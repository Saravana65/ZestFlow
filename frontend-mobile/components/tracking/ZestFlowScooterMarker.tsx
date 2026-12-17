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

export interface ZestFlowScooterMarkerProps {
  headingDeg?: number;
  active?: boolean;
  forceReducedMotion?: boolean;
}

/**
 * Original ZestFlow orange scooter marker with direction-aware rotation
 * and subtle arrival/pickup pulse (disabled under reduced motion).
 */
export function ZestFlowScooterMarker({
  headingDeg = 0,
  active = false,
  forceReducedMotion = false,
}: ZestFlowScooterMarkerProps) {
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (!active || reduced) {
      pulse.value = 1;
      return;
    }
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.08, { duration: 650, easing: easings.easeInOut }),
        withTiming(1, { duration: 650, easing: easings.easeInOut }),
      ),
      -1,
      false,
    );
  }, [active, pulse, reduced]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: pulse.value },
      { rotate: `${headingDeg}deg` },
    ],
  }));

  return (
    <Animated.View
      style={[styles.badge, animStyle]}
      accessibilityLabel="Simulated delivery partner scooter"
      testID="zestflow-scooter-marker"
    >
      <View style={styles.innerRing}>
        <Ionicons name="bicycle" size={18} color={colors.text.inverse} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(252, 128, 25, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerRing: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
});
