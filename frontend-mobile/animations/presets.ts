import {
  FadeIn,
  FadeInDown,
  FadeInLeft,
  FadeInRight,
  FadeInUp,
  FadeOut,
  FadeOutDown,
  FadeOutUp,
  useReducedMotion,
} from 'react-native-reanimated';

import { durations, easings } from '@/theme';

/**
 * Native Reanimated entering/exiting presets aligned with ZestFlow motion tokens.
 * Components should pass these to Animated.View `entering` / `exiting` props,
 * or disable them when `useReducedMotion()` is true.
 */
export const motionPresets = {
  fadeIn: (delayMs = 0) =>
    FadeIn.duration(durations.normal).delay(delayMs).easing(easings.decelerate),
  fadeOut: () => FadeOut.duration(durations.fast).easing(easings.accelerate),

  slideUp: (delayMs = 0) =>
    FadeInDown.duration(durations.normal).delay(delayMs).easing(easings.decelerate),
  slideUpExit: () => FadeOutDown.duration(durations.fast).easing(easings.accelerate),

  slideDown: (delayMs = 0) =>
    FadeInUp.duration(durations.normal).delay(delayMs).easing(easings.decelerate),
  slideDownExit: () => FadeOutUp.duration(durations.fast).easing(easings.accelerate),

  slideFromRight: (delayMs = 0) =>
    FadeInRight.duration(durations.normal).delay(delayMs).easing(easings.decelerate),
  slideFromLeft: (delayMs = 0) =>
    FadeInLeft.duration(durations.normal).delay(delayMs).easing(easings.decelerate),
} as const;

/**
 * Returns undefined when the OS reduced-motion accessibility setting is active,
 * allowing callers to skip non-essential entrance transitions cleanly.
 */
export function useAccessibleMotion<T>(preset: T): T | undefined {
  const reducedMotion = useReducedMotion();
  return reducedMotion ? undefined : preset;
}
