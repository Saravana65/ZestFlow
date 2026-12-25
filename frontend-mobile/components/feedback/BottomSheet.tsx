import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  FadeOut,
  runOnJS,
  SlideInDown,
  SlideOutDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/common';
import { bottomSheetTokens, colors, durations, radius, shadows, spacing, springs } from '@/theme';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  canDismiss?: boolean;
  children: React.ReactNode;
}

const DISMISS_THRESHOLD = 90;

export function BottomSheet({
  visible,
  onClose,
  title,
  canDismiss = true,
  children,
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const translateY = useSharedValue(0);

  const panGesture = Gesture.Pan()
    .activeOffsetY([-10, 10])
    .enabled(canDismiss)
    .onUpdate((event) => {
      if (event.translationY > 0) {
        translateY.value = event.translationY;
      }
    })
    .onEnd((event) => {
      if (canDismiss && (event.translationY > DISMISS_THRESHOLD || event.velocityY > 600)) {
        translateY.value = 0;
        runOnJS(onClose)();
      } else {
        translateY.value = reducedMotion ? 0 : withSpring(0, springs.snappy);
      }
    });

  const dragStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => {
        if (canDismiss) onClose();
      }}
    >
      <View style={styles.root}>
        <Animated.View
          entering={reducedMotion ? undefined : FadeIn.duration(durations.fast)}
          exiting={reducedMotion ? undefined : FadeOut.duration(durations.fast)}
          style={styles.backdrop}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => {
              if (canDismiss) onClose();
            }}
            accessibilityLabel="Dismiss bottom sheet"
          />
        </Animated.View>

        <GestureDetector gesture={panGesture}>
          <Animated.View
            entering={reducedMotion ? undefined : SlideInDown.duration(durations.sheet)}
            exiting={reducedMotion ? undefined : SlideOutDown.duration(durations.fast)}
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, spacing.base) },
              dragStyle,
            ]}
          >
            <View style={styles.handleBar} />
            {title ? (
              <View style={styles.header}>
                <AppText variant="h3">{title}</AppText>
              </View>
            ) : null}
            <View style={styles.content}>{children}</View>
          </Animated.View>
        </GestureDetector>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.surface.overlay,
  },
  sheet: {
    backgroundColor: colors.background.primary,
    borderTopLeftRadius: bottomSheetTokens.borderRadius,
    borderTopRightRadius: bottomSheetTokens.borderRadius,
    paddingTop: spacing.sm,
    paddingHorizontal: bottomSheetTokens.horizontalPadding,
    ...shadows.floating,
  },
  handleBar: {
    width: bottomSheetTokens.dragHandleWidth,
    height: bottomSheetTokens.dragHandleHeight,
    borderRadius: radius.pill,
    backgroundColor: colors.border.default,
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  header: {
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
    marginBottom: spacing.md,
  },
  content: {
    gap: spacing.md,
  },
});
