import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import { colors, fittsTargets, interactionScales, radius, spacing, springs } from '@/theme';

export type MorphButtonState =
  | 'idle'
  | 'processing'
  | 'success'
  | 'failure'
  | 'disabled';

export interface MorphingProgressButtonProps {
  label: string;
  processingLabel?: string;
  successLabel?: string;
  failureLabel?: string;
  state: MorphButtonState;
  onPress: () => void;
  forceReducedMotion?: boolean;
  testID?: string;
}

export function MorphingProgressButton({
  label,
  processingLabel = 'Processing...',
  successLabel = 'Done',
  failureLabel = 'Retry',
  state,
  onPress,
  forceReducedMotion = false,
  testID,
}: MorphingProgressButtonProps) {
  const { light, success } = useHaptics();
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;
  const scale = useSharedValue(1);

  useEffect(() => {
    if (state === 'success') {
      success();
      if (!reduced) {
        scale.value = withSpring(1.03, springs.snappy, () => {
          scale.value = withSpring(1, springs.gentle);
        });
      }
    }
  }, [reduced, scale, state, success]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const isDisabled = state === 'disabled' || state === 'processing';
  const bg =
    state === 'success'
      ? colors.status.success
      : state === 'failure'
        ? colors.status.error
        : state === 'disabled'
          ? colors.text.muted
          : colors.brand.primary;

  const text =
    state === 'processing'
      ? processingLabel
      : state === 'success'
        ? successLabel
        : state === 'failure'
          ? failureLabel
          : label;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityState={{ disabled: isDisabled, busy: state === 'processing' }}
      disabled={isDisabled}
      onPress={() => {
        if (isDisabled) return;
        light();
        onPress();
      }}
      onPressIn={() => {
        if (isDisabled || reduced) return;
        scale.value = withSpring(interactionScales.pressDown, springs.snappy);
      }}
      onPressOut={() => {
        if (reduced) return;
        scale.value = withSpring(1, springs.snappy);
      }}
      testID={testID}
    >
      <Animated.View style={[styles.button, { backgroundColor: bg }, animStyle]}>
        {state === 'processing' ? (
          <ActivityIndicator size="small" color={colors.text.inverse} />
        ) : state === 'success' ? (
          <Ionicons name="checkmark-circle" size={18} color={colors.text.inverse} />
        ) : state === 'failure' ? (
          <Ionicons name="refresh" size={18} color={colors.text.inverse} />
        ) : null}
        <AppText variant="button" color={colors.text.inverse}>
          {text}
        </AppText>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: fittsTargets.minTouchSize,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
});
