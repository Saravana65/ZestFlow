import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { AnimatedPressable } from '@/components/common/AnimatedPressable';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import { colors, motionDurations, radius, shadows, spacing } from '@/theme';

export interface UndoSnackbarProps {
  visible: boolean;
  message: string;
  undoLabel?: string;
  durationMs?: number;
  onUndo: () => void;
  onDismiss: () => void;
  testID?: string;
}

/**
 * Reversible-action Undo snackbar with shorter exit than entrance and 5s default window.
 */
export function UndoSnackbar({
  visible,
  message,
  undoLabel = 'Undo',
  durationMs = 5000,
  onUndo,
  onDismiss,
  testID = 'undo-snackbar',
}: UndoSnackbarProps) {
  const reduced = useEffectiveReducedMotion();
  const { selection } = useHaptics();

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(timer);
  }, [durationMs, onDismiss, visible]);

  if (!visible) return null;

  return (
    <Animated.View
      entering={reduced ? undefined : FadeInDown.duration(motionDurations.popoverEnter)}
      exiting={reduced ? undefined : FadeOutDown.duration(motionDurations.popoverExit)}
      accessibilityLiveRegion="polite"
      style={styles.container}
      testID={testID}
    >
      <View style={styles.msgWrap}>
        <AppText variant="bodySmall" color={colors.text.inverse} numberOfLines={2}>
          {message}
        </AppText>
      </View>

      <AnimatedPressable
        accessibilityRole="button"
        accessibilityLabel={`${undoLabel}: ${message}`}
        hitSlop={8}
        onPress={() => {
          selection();
          onUndo();
          onDismiss();
        }}
        style={styles.undoBtn}
        testID={`${testID}-action`}
      >
        <AppText variant="captionBold" color={colors.brand.primaryLight}>
          {undoLabel}
        </AppText>
      </AnimatedPressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: spacing.base,
    right: spacing.base,
    bottom: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    backgroundColor: colors.background.dark,
    borderRadius: radius.md,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    ...shadows.floating,
  },
  msgWrap: {
    flex: 1,
  },
  undoBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    minHeight: 36,
    justifyContent: 'center',
  },
});
