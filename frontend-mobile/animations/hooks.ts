import {
  Extrapolation,
  interpolate,
  SharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useEffect } from 'react';

import { useProfileStore } from '@/stores/useProfileStore';
import { durations, easings, interactionScales, springs } from '@/theme';

/**
 * Returns true when either the OS reduced-motion setting or the local
 * profile reducedMotionOverride setting is enabled.
 */
export function useEffectiveReducedMotion(): boolean {
  const systemReduced = Boolean(useReducedMotion());
  const userOverride = useProfileStore((s) => s.profile.reducedMotionOverride);
  return systemReduced || userOverride;
}

/**
 * Provides 60 FPS press-scale feedback on UI thread worklets.
 */
export function usePressScale(targetScale: number = interactionScales.pressDown) {
  const scale = useSharedValue(1);
  const reducedMotion = useReducedMotion();

  const onPressIn = () => {
    if (reducedMotion) return;
    scale.value = withSpring(targetScale, springs.snappy);
  };

  const onPressOut = () => {
    if (reducedMotion) return;
    scale.value = withSpring(interactionScales.rest, springs.snappy);
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return { animatedStyle, onPressIn, onPressOut };
}

/**
 * Continuous shimmer progress (0 -> 1) for SkeletonLoader.
 */
export function useShimmerProgress(active = true) {
  const progress = useSharedValue(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (!active || reducedMotion) {
      progress.value = 0.5;
      return;
    }
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, {
        duration: durations.shimmer,
        easing: easings.linear,
      }),
      -1,
      false,
    );
  }, [active, progress, reducedMotion]);

  return progress;
}

/**
 * Smooth image fade-in animation once Expo Image finishes loading.
 */
export function useImageLoadTransition() {
  const opacity = useSharedValue(0);
  const reducedMotion = useReducedMotion();

  const onLoadEnd = () => {
    opacity.value = reducedMotion
      ? 1
      : withTiming(1, {
          duration: durations.normal,
          easing: easings.decelerate,
        });
  };

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  return { animatedStyle, onLoadEnd };
}

/**
 * Scroll-driven header elevation/collapse helper running on the UI thread.
 */
export function useScrollHeaderAnimation(collapseDistance = 80) {
  const scrollY = useSharedValue(0);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  const headerBackgroundStyle = useAnimatedStyle(() => {
    const opacity = interpolate(
      scrollY.value,
      [0, collapseDistance],
      [0, 1],
      Extrapolation.CLAMP,
    );
    return { opacity };
  });

  const parallaxStyle = useAnimatedStyle(() => {
    const translateY = interpolate(
      scrollY.value,
      [0, collapseDistance * 2],
      [0, -collapseDistance * 0.35],
      Extrapolation.CLAMP,
    );
    return { transform: [{ translateY }] };
  });

  return { scrollY, scrollHandler, headerBackgroundStyle, parallaxStyle };
}

/**
 * Shared screen transition options for Expo Router Stack navigators.
 */
export const stackScreenTransitionOptions = {
  headerShown: false,
  animation: 'slide_from_right' as const,
  gestureEnabled: true,
};

export const modalScreenTransitionOptions = {
  headerShown: false,
  animation: 'slide_from_bottom' as const,
  presentation: 'modal' as const,
};

export type { SharedValue };
