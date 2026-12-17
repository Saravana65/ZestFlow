import React, { useEffect, useState } from 'react';
import { LayoutChangeEvent, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useEffectiveReducedMotion } from '@/animations';
import { AppText } from '@/components/common/AppText';
import { useHaptics } from '@/hooks';
import { colors, fittsTargets, radius, spacing, springs } from '@/theme';

export interface SegmentedOption<T extends string> {
  key: T;
  label: string;
}

export interface AnimatedSegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  selectedKey: T;
  onSelect: (key: T) => void;
  scrollable?: boolean;
  forceReducedMotion?: boolean;
  testIDPrefix?: string;
}

export function AnimatedSegmentedControl<T extends string>({
  options,
  selectedKey,
  onSelect,
  scrollable = false,
  forceReducedMotion = false,
  testIDPrefix = 'segment',
}: AnimatedSegmentedControlProps<T>) {
  const { selection } = useHaptics();
  const sysReduced = useEffectiveReducedMotion();
  const reduced = forceReducedMotion || sysReduced;

  const [layouts, setLayouts] = useState<Record<string, { x: number; width: number }>>({});
  const pillX = useSharedValue(0);
  const pillWidth = useSharedValue(0);

  useEffect(() => {
    const target = layouts[selectedKey];
    if (!target) return;
    if (reduced) {
      pillX.value = target.x;
      pillWidth.value = target.width;
      return;
    }
    pillX.value = withSpring(target.x, springs.snappy);
    pillWidth.value = withSpring(target.width, springs.snappy);
  }, [layouts, pillWidth, pillX, reduced, selectedKey]);

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillX.value }],
    width: pillWidth.value,
    opacity: pillWidth.value > 0 ? 1 : 0,
  }));

  const handleItemLayout = (key: string, e: LayoutChangeEvent) => {
    const { x, width } = e.nativeEvent.layout;
    setLayouts((prev) => {
      if (prev[key]?.x === x && prev[key]?.width === width) return prev;
      return { ...prev, [key]: { x, width } };
    });
  };

  const inner = (
    <View style={styles.track}>
      <Animated.View style={[styles.activePill, pillStyle]} />
      {options.map((opt) => {
        const active = opt.key === selectedKey;
        return (
          <Pressable
            key={opt.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onLayout={(e) => handleItemLayout(opt.key, e)}
            onPress={() => {
              selection();
              onSelect(opt.key);
            }}
            style={[styles.tab, !scrollable && styles.tabFlex]}
            testID={`${testIDPrefix}-${opt.key}`}
          >
            <AppText
              variant="captionBold"
              color={active ? colors.text.primary : colors.text.secondary}
              numberOfLines={1}
            >
              {opt.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );

  if (scrollable) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {inner}
      </ScrollView>
    );
  }

  return inner;
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    backgroundColor: colors.background.tertiary,
    borderRadius: radius.md,
    padding: 3,
    position: 'relative',
  },
  activePill: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 0,
    backgroundColor: colors.surface.card,
    borderRadius: radius.sm,
  },
  tab: {
    minHeight: fittsTargets.minTouchSize - 8,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  tabFlex: {
    flex: 1,
  },
});
