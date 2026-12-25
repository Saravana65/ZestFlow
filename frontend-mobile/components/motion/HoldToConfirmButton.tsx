import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import { colors, fittsTargets, motionDurations, radius, spacing } from '@/theme';

export interface HoldToConfirmButtonProps {
  label: string;
  holdingLabel?: string;
  completedLabel?: string;
  holdDurationMs?: number;
  disabled?: boolean;
  onConfirm: () => void;
  forceReducedMotion?: boolean;
  testID?: string;
}

export function HoldToConfirmButton({
  label,
  holdingLabel = 'Keep holding to confirm...',
  completedLabel = 'Confirmed',
  holdDurationMs = motionDurations.holdConfirm,
  disabled = false,
  onConfirm,
  forceReducedMotion = false,
  testID,
}: HoldToConfirmButtonProps) {
  const { light, success } = useHaptics();
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;

  const [phase, setPhase] = useState<'idle' | 'holding' | 'confirmed'>('idle');
  const [tapArmed, setTapArmed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const confirmedRef = useRef(false);
  const progress = useSharedValue(0);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => () => clearTimer(), []);

  const triggerConfirm = () => {
    if (confirmedRef.current || disabled) return;
    confirmedRef.current = true;
    setPhase('confirmed');
    progress.value = 1;
    success();
    onConfirm();
  };

  const handlePressIn = () => {
    if (disabled || confirmedRef.current) return;
    light();
    setPhase('holding');
    progress.value = reduced
      ? 1
      : withTiming(1, { duration: holdDurationMs });
    clearTimer();
    timerRef.current = setTimeout(triggerConfirm, holdDurationMs);
  };

  const handlePressOut = () => {
    if (confirmedRef.current) return;
    clearTimer();
    setPhase('idle');
    progress.value = reduced ? 0 : withTiming(0, { duration: motionDurations.micro });
  };

  const fillStyle = useAnimatedStyle(() => ({
    width: `${Math.round(progress.value * 100)}%`,
  }));

  return (
    <View style={styles.wrapper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}. Hold for ${Math.round(holdDurationMs / 100) / 10} seconds to confirm.`}
        accessibilityState={{ disabled: disabled || phase === 'confirmed' }}
        disabled={disabled || phase === 'confirmed'}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[
          styles.button,
          (disabled || phase === 'confirmed') && styles.buttonDisabled,
        ]}
        testID={testID}
      >
        <Animated.View style={[styles.fill, fillStyle]} />
        <AppText variant="button" color={colors.text.inverse} style={styles.text}>
          {phase === 'confirmed'
            ? completedLabel
            : phase === 'holding'
              ? holdingLabel
              : label}
        </AppText>
      </Pressable>

      {/* Accessible tap-and-confirm alternative for screen readers / reduced dexterity */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          tapArmed ? `Confirm ${label} now` : `Alternative: tap twice to ${label}`
        }
        disabled={disabled || phase === 'confirmed'}
        onPress={() => {
          if (!tapArmed) {
            light();
            setTapArmed(true);
            return;
          }
          triggerConfirm();
        }}
        style={styles.altBtn}
        testID={testID ? `${testID}-accessible-alt` : undefined}
      >
        <AppText variant="caption" color={colors.text.secondary}>
          {tapArmed ? 'Tap again to confirm action' : 'Or tap here twice as an accessible alternative'}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs,
  },
  button: {
    minHeight: fittsTargets.minTouchSize,
    borderRadius: radius.md,
    backgroundColor: colors.status.error,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  text: {
    zIndex: 1,
  },
  altBtn: {
    alignItems: 'center',
    paddingVertical: 4,
  },
});
