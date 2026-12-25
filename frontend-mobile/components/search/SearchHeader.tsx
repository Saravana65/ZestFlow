import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, StyleSheet, TextInput, View } from 'react-native';

import {
  useMeasuredElement,
  useSpatialTransitionStore,
  useTransitionCleanup,
} from '@/animations';
import { AnimatedPressable, IconButton } from '@/components/common';
import { useAppTheme } from '@/hooks/useAppTheme';
import { colors, iconSizes, radius, spacing, typographyVariants } from '@/theme';

export interface SearchHeaderProps {
  value: string;
  onChangeText: (text: string) => void;
  onBackPress: () => void;
  onSubmit?: () => void;
  onClear?: () => void;
  onVoicePress?: () => void;
  isListening?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
}

export function SearchHeader({
  value,
  onChangeText,
  onBackPress,
  onSubmit,
  onClear,
  onVoicePress,
  isListening = false,
  autoFocus = true,
  placeholder = 'Search restaurants, dishes or budgets (e.g. under ₹150)',
}: SearchHeaderProps) {
  const { palette } = useAppTheme();
  const [focused, setFocused] = useState(false);
  const { ref: destRef, measure } = useMeasuredElement(radius.md);
  const registerDestination = useSpatialTransitionStore((s) => s.registerDestination);
  useTransitionCleanup('search-bar');

  useEffect(() => {
    void measure().then((rect) => {
      if (rect) {
        registerDestination('search-bar', rect);
      }
    });
  }, [measure, registerDestination]);

  return (
    <View style={styles.wrapper}>
      <IconButton
        icon={<Ionicons name="arrow-back" size={iconSizes.md} color={palette.text.primary} />}
        accessibilityLabel="Go back"
        variant="ghost"
        onPress={() => {
          Keyboard.dismiss();
          onBackPress();
        }}
      />

      <View
        ref={destRef}
        collapsable={false}
        style={[
          styles.inputBox,
          {
            backgroundColor: palette.surface.card,
            borderColor: focused ? palette.brand.primary : palette.border.default,
          },
        ]}
      >
        <Ionicons
          name="search"
          size={iconSizes.sm}
          color={focused ? palette.brand.primary : palette.text.tertiary}
        />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={palette.text.tertiary}
          autoFocus={autoFocus}
          returnKeyType="search"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={() => {
            Keyboard.dismiss();
            onSubmit?.();
          }}
          style={[
            typographyVariants.body,
            styles.input,
            { color: palette.text.primary },
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null,
          ]}
        />
        {value.length > 0 ? (
          <AnimatedPressable
            onPress={() => {
              onChangeText('');
              onClear?.();
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Clear search query"
          >
            <Ionicons name="close-circle" size={iconSizes.md} color={palette.text.tertiary} />
          </AnimatedPressable>
        ) : null}
        {onVoicePress ? (
          <AnimatedPressable
            onPress={onVoicePress}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={isListening ? 'Stop voice search' : 'Start voice search'}
            testID="search-voice-button"
          >
            <Ionicons
              name={isListening ? 'mic' : 'mic-outline'}
              size={iconSizes.md}
              color={isListening ? colors.status.error : palette.brand.primary}
            />
          </AnimatedPressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    backgroundColor: colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
    gap: spacing.xs,
  },
  inputBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border.default,
    backgroundColor: colors.surface.muted,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  inputBoxFocused: {
    borderColor: colors.border.focus,
    backgroundColor: colors.background.primary,
  },
  input: {
    flex: 1,
    color: colors.text.primary,
    paddingVertical: 0,
  },
});
