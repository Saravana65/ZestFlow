import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleProp, StyleSheet, TextInput, View, ViewStyle } from 'react-native';

import { useMeasuredElement, useSpatialTransitionStore } from '@/animations';
import { AnimatedPressable, AppText } from '@/components/common';
import { colors, iconSizes, radius, shadows, spacing, typographyVariants } from '@/theme';

export interface SearchBarProps {
  value?: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  onPress?: () => void;
  onVoicePress?: () => void;
  readOnly?: boolean;
  autoFocus?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function SearchBar({
  value,
  onChangeText,
  placeholder = "Search for 'Biryani', 'Pizza' or restaurants",
  onPress,
  onVoicePress,
  readOnly = false,
  autoFocus = false,
  style,
}: SearchBarProps) {
  const { ref: barRef, measure } = useMeasuredElement(radius.md);
  const beginTransition = useSpatialTransitionStore((s) => s.beginTransition);

  const handleReadOnlyPress = () => {
    if (!onPress) return;
    void measure().then((rect) => {
      if (rect) {
        beginTransition('search-bar', rect, { label: placeholder });
      }
    });
    onPress();
  };

  const content = (
    <View ref={barRef} collapsable={false} style={[styles.container, style]}>
      {readOnly ? (
        <AppText
          variant="body"
          color={colors.text.tertiary}
          numberOfLines={1}
          style={styles.inputText}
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
          style={[typographyVariants.body, styles.input]}
        />
      )}

      <View style={styles.actionsRow}>
        <Ionicons name="search" size={iconSizes.md} color={colors.text.secondary} />
        <View style={styles.divider} />
        {readOnly ? (
          <Ionicons name="mic-outline" size={iconSizes.md} color={colors.brand.primary} />
        ) : (
          <AnimatedPressable
            onPress={onVoicePress}
            hapticFeedback
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Voice search"
          >
            <Ionicons name="mic-outline" size={iconSizes.md} color={colors.brand.primary} />
          </AnimatedPressable>
        )}
      </View>
    </View>
  );

  if (readOnly && onPress) {
    return (
      <AnimatedPressable onPress={handleReadOnlyPress} hapticFeedback accessibilityRole="search">
        {content}
      </AnimatedPressable>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    paddingHorizontal: spacing.md,
    height: 48,
    gap: spacing.sm,
    ...shadows.sm,
  },
  input: {
    flex: 1,
    color: colors.text.primary,
    paddingVertical: 0,
  },
  inputText: {
    flex: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  divider: {
    width: 1,
    height: 18,
    backgroundColor: colors.border.subtle,
  },
});
