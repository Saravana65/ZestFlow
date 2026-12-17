import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useEffectiveReducedMotion } from '@/animations';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import {
  colors,
  easings,
  fittsTargets,
  motionDurations,
  popoverScales,
  radius,
  shadows,
  spacing,
} from '@/theme';

export interface OriginMenuOption {
  id: string;
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  selected?: boolean;
}

export interface OriginAwareMenuProps {
  visible: boolean;
  anchor: { x: number; y: number; width: number; height: number } | null;
  options: OriginMenuOption[];
  onSelect: (optionId: string) => void;
  onClose: () => void;
  forceReducedMotion?: boolean;
}

export function OriginAwareMenu({
  visible,
  anchor,
  options,
  onSelect,
  onClose,
  forceReducedMotion = false,
}: OriginAwareMenuProps) {
  const { selection } = useHaptics();
  const { width: screenW, height: screenH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;
  const scale = useSharedValue(reduced ? popoverScales.final : popoverScales.initial);
  const opacity = useSharedValue(reduced ? 1 : 0);

  useEffect(() => {
    if (!visible) return;
    if (reduced) {
      scale.value = popoverScales.final;
      opacity.value = 1;
      return;
    }
    scale.value = popoverScales.initial;
    opacity.value = 0;
    scale.value = withTiming(popoverScales.final, {
      duration: motionDurations.popoverEnter,
      easing: easings.easeInOut,
    });
    opacity.value = withTiming(1, {
      duration: motionDurations.popoverEnter,
      easing: easings.easeInOut,
    });
  }, [opacity, reduced, scale, visible]);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  if (!visible) return null;

  const menuW = 210;
  const rawLeft = anchor ? anchor.x + anchor.width - menuW : screenW - menuW - 16;
  const clampedLeft = Math.max(12, Math.min(screenW - menuW - 12, rawLeft));
  const rawTop = anchor ? anchor.y + anchor.height + 6 : insets.top + 56;
  const clampedTop = Math.max(
    insets.top + 8,
    Math.min(screenH - insets.bottom - options.length * 48 - 20, rawTop),
  );

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose} testID="origin-menu-backdrop">
        <Animated.View
          exiting={reduced ? undefined : FadeOut.duration(motionDurations.popoverExit)}
          style={[styles.menu, { left: clampedLeft, top: clampedTop, width: menuW }, animStyle]}
          testID="origin-aware-menu"
        >
          {options.map((opt) => (
            <Pressable
              key={opt.id}
              accessibilityRole="menuitem"
              onPress={() => {
                selection();
                onSelect(opt.id);
                onClose();
              }}
              style={[styles.item, opt.selected && styles.itemSelected]}
              testID={`origin-menu-item-${opt.id}`}
            >
              {opt.icon ? (
                <Ionicons
                  name={opt.icon}
                  size={16}
                  color={opt.selected ? colors.brand.primaryDark : colors.text.secondary}
                />
              ) : null}
              <AppText
                variant="bodySmall"
                color={opt.selected ? colors.brand.primaryDark : colors.text.primary}
                style={styles.flex}
              >
                {opt.label}
              </AppText>
              {opt.selected ? (
                <Ionicons name="checkmark" size={16} color={colors.brand.primary} />
              ) : null}
            </Pressable>
          ))}
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.12)',
  },
  menu: {
    position: 'absolute',
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    paddingVertical: spacing.xs,
    ...shadows.lg,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: fittsTargets.minTouchSize - 4,
    paddingHorizontal: spacing.md,
  },
  itemSelected: {
    backgroundColor: colors.brand.primaryTint,
  },
  flex: {
    flex: 1,
  },
});
