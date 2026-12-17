import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { SkeletonLoader } from '@/components/feedback/SkeletonLoader';
import { motionDurations } from '@/theme';

export interface SkeletonHandoffProps {
  loading: boolean;
  skeletonHeight: number;
  skeletonRadius?: number;
  children: React.ReactNode;
  forceReducedMotion?: boolean;
}

export function SkeletonHandoff({
  loading,
  skeletonHeight,
  skeletonRadius = 12,
  children,
  forceReducedMotion = false,
}: SkeletonHandoffProps) {
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;

  if (loading) {
    return (
      <Animated.View
        exiting={reduced ? undefined : FadeOut.duration(motionDurations.micro)}
        style={{ minHeight: skeletonHeight }}
        testID="skeleton-handoff-loading"
      >
        <SkeletonLoader height={skeletonHeight} borderRadius={skeletonRadius} />
      </Animated.View>
    );
  }

  return (
    <Animated.View
      entering={reduced ? undefined : FadeIn.duration(motionDurations.component)}
      style={styles.ready}
      testID="skeleton-handoff-content"
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  ready: {
    width: '100%',
  },
});
