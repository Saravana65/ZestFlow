import React, { useRef } from 'react';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { easings, motionDurations, staggerIntervals } from '@/theme';

export interface StaggeredRowProps {
  index: number;
  maxAnimatedRows?: number;
  children: React.ReactNode;
}

/**
 * Staggers only the first N visible rows once without re-animating on scroll.
 */
export function StaggeredRow({
  index,
  maxAnimatedRows = 6,
  children,
}: StaggeredRowProps) {
  const reduced = useEffectiveReducedMotion();
  const hasMounted = useRef(false);
  const shouldAnimate = !reduced && !hasMounted.current && index < maxAnimatedRows;
  hasMounted.current = true;

  if (!shouldAnimate) {
    return <>{children}</>;
  }

  return (
    <Animated.View
      entering={FadeInDown.duration(motionDurations.micro)
        .delay(index * staggerIntervals.fast)
        .easing(easings.easeInOut)}
    >
      {children}
    </Animated.View>
  );
}
