import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { AppText } from '@/components/common/AppText';
import { SchematicPoint } from '@/models';
import { colors, durations, radius, shadows, spacing } from '@/theme';

export interface AnimatedRiderMarkerProps {
  position: SchematicPoint;
  headingDeg: number;
  mapWidth: number;
  mapHeight: number;
  isActive: boolean;
  label?: string;
}

export function AnimatedRiderMarker({
  position,
  headingDeg,
  mapWidth,
  mapHeight,
  isActive,
  label = 'Simulated Rider',
}: AnimatedRiderMarkerProps) {
  const reducedMotion = useReducedMotion();
  const leftVal = useSharedValue(position.x * mapWidth);
  const topVal = useSharedValue(position.y * mapHeight);

  useEffect(() => {
    const nextX = position.x * mapWidth;
    const nextY = position.y * mapHeight;
    if (reducedMotion || !isActive) {
      leftVal.value = nextX;
      topVal.value = nextY;
      return;
    }
    leftVal.value = withTiming(nextX, { duration: durations.normal });
    topVal.value = withTiming(nextY, { duration: durations.normal });
  }, [isActive, leftVal, mapHeight, mapWidth, position.x, position.y, reducedMotion, topVal]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: leftVal.value - 18 },
      { translateY: topVal.value - 18 },
    ],
  }));

  return (
    <Animated.View style={[styles.wrapper, animStyle]} testID="animated-rider-marker">
      <View
        style={[
          styles.badge,
          { transform: [{ rotate: `${Math.round(headingDeg)}deg` }] },
        ]}
      >
        <Ionicons name="bicycle" size={16} color={colors.text.inverse} />
      </View>
      <View style={styles.caption}>
        <AppText variant="overline" color={colors.brand.primaryDark} numberOfLines={1}>
          {label}
        </AppText>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    top: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2.5,
    borderColor: colors.text.inverse,
    ...shadows.md,
  },
  caption: {
    marginTop: 2,
    paddingHorizontal: spacing.xs,
    paddingVertical: 1,
    borderRadius: radius.xs,
    backgroundColor: colors.brand.primaryTint,
  },
});
