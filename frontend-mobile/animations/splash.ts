import { useEffect } from 'react';
import {
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { durations, easings } from '@/theme';

interface EntrySplashOptions {
  readyToNavigate: boolean;
  onAnimationComplete: () => void;
}

/**
 * Controlled Reanimated entry sequence for the Splash screen.
 * Avoids excessive bouncing or spinning; smoothly scales (0.92 -> 1),
 * fades (0 -> 1), and settles (10dp -> 0) before handing off to the next route.
 */
export function useEntrySplashAnimation({
  readyToNavigate,
  onAnimationComplete,
}: EntrySplashOptions) {
  const reducedMotion = useReducedMotion();
  const logoOpacity = useSharedValue(reducedMotion ? 1 : 0);
  const logoScale = useSharedValue(reducedMotion ? 1 : 0.92);
  const logoTranslateY = useSharedValue(reducedMotion ? 0 : 10);
  const taglineOpacity = useSharedValue(reducedMotion ? 1 : 0);

  useEffect(() => {
    if (reducedMotion) {
      logoOpacity.value = 1;
      logoScale.value = 1;
      logoTranslateY.value = 0;
      taglineOpacity.value = 1;
      return;
    }

    logoOpacity.value = withTiming(1, {
      duration: durations.normal,
      easing: easings.decelerate,
    });
    logoScale.value = withTiming(1, {
      duration: durations.slow,
      easing: easings.decelerate,
    });
    logoTranslateY.value = withTiming(0, {
      duration: durations.slow,
      easing: easings.decelerate,
    });
    taglineOpacity.value = withDelay(
      durations.fast,
      withTiming(1, {
        duration: durations.normal,
        easing: easings.decelerate,
      }),
    );
  }, [logoOpacity, logoScale, logoTranslateY, reducedMotion, taglineOpacity]);

  useEffect(() => {
    if (!readyToNavigate) return;

    if (reducedMotion) {
      onAnimationComplete();
      return;
    }

    const timer = setTimeout(() => {
      logoOpacity.value = withTiming(
        0.95,
        { duration: durations.instant, easing: easings.accelerate },
        (finished) => {
          if (finished) {
            runOnJS(onAnimationComplete)();
          }
        },
      );
    }, durations.slow);

    return () => clearTimeout(timer);
  }, [logoOpacity, onAnimationComplete, readyToNavigate, reducedMotion]);

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }, { translateY: logoTranslateY.value }],
  }));

  const taglineStyle = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
  }));

  return { logoStyle, taglineStyle };
}
