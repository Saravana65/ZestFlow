import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { AppText } from '@/components/common/AppText';
import { colors, easings, gradients, spacing } from '@/theme';

import { AnimatedZSymbol } from './AnimatedZSymbol';
import { BrandRevealOverlay } from './BrandRevealOverlay';
import { ZestFlowWordmark } from './ZestFlowWordmark';

export interface ZestFlowEntryAnimationProps {
  readyToNavigate: boolean;
  onAnimationComplete: () => void;
  forceReducedMotion?: boolean;
}

/**
 * ZestFlow signature cold-launch reveal:
 * 0-100ms orange canvas -> 100-300ms Z clip reveal -> 300-450ms Z glide ->
 * 450-650ms "estFlow" reveal -> 650-800ms finishing sweep -> 850ms transition.
 */
export function ZestFlowEntryAnimation({
  readyToNavigate,
  onAnimationComplete,
  forceReducedMotion = false,
}: ZestFlowEntryAnimationProps) {
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;
  const completedRef = useRef(false);

  const zReveal = useSharedValue(reduced ? 1 : 0);
  const zReposition = useSharedValue(reduced ? 1 : 0);
  const wordmarkReveal = useSharedValue(reduced ? 1 : 0);
  const sweepProgress = useSharedValue(reduced ? 1 : 0);
  const containerOpacity = useSharedValue(reduced ? 0 : 1);

  useEffect(() => {
    if (reduced) {
      containerOpacity.value = withTiming(1, { duration: 180, easing: easings.easeInOut });
      return;
    }

    zReveal.value = withDelay(
      100,
      withTiming(1, { duration: 200, easing: easings.decelerate }),
    );
    zReposition.value = withDelay(
      300,
      withTiming(1, { duration: 150, easing: easings.easeInOut }),
    );
    wordmarkReveal.value = withDelay(
      450,
      withTiming(1, { duration: 200, easing: easings.decelerate }),
    );
    sweepProgress.value = withDelay(
      650,
      withTiming(1, { duration: 150, easing: easings.easeInOut }),
    );
  }, [containerOpacity, reduced, sweepProgress, wordmarkReveal, zReposition, zReveal]);

  useEffect(() => {
    if (!readyToNavigate || completedRef.current) return;
    const delayMs = reduced ? 240 : 880;
    const timer = setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        onAnimationComplete();
      }
    }, delayMs);
    return () => clearTimeout(timer);
  }, [onAnimationComplete, readyToNavigate, reduced]);

  const fadeStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
  }));

  return (
    <LinearGradient
      colors={gradients.logoCover}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.root}
    >
      <BrandRevealOverlay sweepProgress={sweepProgress} reducedMotion={reduced} />
      <Animated.View style={[styles.centerBlock, fadeStyle]} testID="zestflow-entry-animation">
        <View style={styles.wordmarkRow}>
          <AnimatedZSymbol
            revealProgress={zReveal}
            repositionProgress={zReposition}
            reducedMotion={reduced}
          />
          <ZestFlowWordmark wordmarkProgress={wordmarkReveal} reducedMotion={reduced} />
        </View>
        <AppText variant="caption" color="rgba(255,255,255,0.9)" style={styles.tagline}>
          Campus Food Logistics • Unofficial Prototype
        </AppText>
      </Animated.View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brand.primary,
  },
  centerBlock: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  tagline: {
    letterSpacing: 0.3,
  },
});
