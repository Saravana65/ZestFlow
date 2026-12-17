import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Keyboard, StyleSheet, TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { AnimatedPressable, AppText } from '@/components/common';
import { colors, durations, iconSizes, radius, spacing, typographyVariants } from '@/theme';

export interface LocationSearchBarProps {
  value?: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  autoFocus?: boolean;
  onPress?: () => void;
  onClear?: () => void;
}

export function LocationSearchBar({
  value = '',
  onChangeText,
  placeholder = 'Search campus gate, hostel or block',
  readOnly = false,
  autoFocus = false,
  onPress,
  onClear,
}: LocationSearchBarProps) {
  const [focused, setFocused] = useState(false);
  const focusProgress = useSharedValue(0);

  const animatedBorderStyle = useAnimatedStyle(() => ({
    borderColor:
      focusProgress.value > 0.5 ? colors.border.focus : colors.border.default,
  }));

  const handleFocus = () => {
    setFocused(true);
    focusProgress.value = withTiming(1, { duration: durations.fast });
  };

  const handleBlur = () => {
    setFocused(false);
    focusProgress.value = withTiming(0, { duration: durations.fast });
  };

  const inner = (
    <Animated.View
      style={[
        styles.container,
        animatedBorderStyle,
        focused && styles.focusedShadow,
      ]}
    >
      <Ionicons
        name="search"
        size={iconSizes.md}
        color={focused ? colors.brand.primary : colors.text.tertiary}
      />

      {readOnly ? (
        <AppText
          variant="body"
          color={colors.text.tertiary}
          numberOfLines={1}
          style={styles.readOnlyText}
        >
          {placeholder}
        </AppText>
      ) : (
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.text.tertiary}
          autoFocus={autoFocus}
          returnKeyType="search"
          onFocus={handleFocus}
          onBlur={handleBlur}
          onSubmitEditing={() => Keyboard.dismiss()}
          style={[typographyVariants.body, styles.input]}
        />
      )}

      {!readOnly && value.length > 0 ? (
        <AnimatedPressable
          onPress={() => {
            onChangeText?.('');
            onClear?.();
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Clear location search"
        >
          <Ionicons name="close-circle" size={iconSizes.md} color={colors.text.tertiary} />
        </AnimatedPressable>
      ) : null}
    </Animated.View>
  );

  if (readOnly && onPress) {
    return (
      <AnimatedPressable onPress={onPress} hapticFeedback accessibilityRole="search">
        {inner}
      </AnimatedPressable>
    );
  }

  return inner;
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface.card,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border.default,
    paddingHorizontal: spacing.md,
    height: 48,
    gap: spacing.sm,
  },
  focusedShadow: {
    backgroundColor: colors.background.primary,
  },
  input: {
    flex: 1,
    color: colors.text.primary,
    paddingVertical: 0,
  },
  readOnlyText: {
    flex: 1,
  },
});
