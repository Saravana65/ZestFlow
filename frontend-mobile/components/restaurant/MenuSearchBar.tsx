import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Keyboard, StyleSheet, TextInput, View } from 'react-native';

import { AnimatedPressable } from '@/components/common';
import { colors, iconSizes, radius, spacing, typographyVariants } from '@/theme';

export interface MenuSearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  restaurantName: string;
  inputRef?: React.RefObject<React.ComponentRef<typeof TextInput> | null>;
}

export function MenuSearchBar({
  value,
  onChangeText,
  restaurantName,
  inputRef,
}: MenuSearchBarProps) {
  return (
    <View style={styles.container}>
      <Ionicons name="search" size={iconSizes.sm} color={colors.text.tertiary} />
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        placeholder={`Search in ${restaurantName}`}
        placeholderTextColor={colors.text.tertiary}
        returnKeyType="search"
        onSubmitEditing={() => Keyboard.dismiss()}
        style={[typographyVariants.body, styles.input]}
      />
      {value.length > 0 ? (
        <AnimatedPressable
          onPress={() => onChangeText('')}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Clear menu search"
        >
          <Ionicons name="close-circle" size={iconSizes.md} color={colors.text.tertiary} />
        </AnimatedPressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background.primary,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.default,
    paddingHorizontal: spacing.md,
    height: 44,
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    color: colors.text.primary,
    paddingVertical: 0,
  },
});
