import React from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { colors, radius, spacing, typographyVariants } from '@/theme';

export interface ReviewCommentInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  maxLength?: number;
  testID?: string;
}

export function ReviewCommentInput({
  value,
  onChangeText,
  placeholder = 'Share optional kitchen, freshness, or packaging notes (no personal info)',
  maxLength = 300,
  testID = 'review-comment-input',
}: ReviewCommentInputProps) {
  return (
    <View style={styles.wrapper}>
      <TextInput
        value={value}
        onChangeText={(next) => onChangeText(next.slice(0, maxLength))}
        placeholder={placeholder}
        placeholderTextColor={colors.text.muted}
        multiline
        maxLength={maxLength}
        style={styles.input}
        textAlignVertical="top"
        accessibilityLabel="Written review feedback"
        testID={testID}
      />
      <AppText variant="caption" color={colors.text.tertiary} align="right">
        {value.length}/{maxLength}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 4,
  },
  input: {
    ...typographyVariants.bodySmall,
    minHeight: 80,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.background.primary,
    color: colors.text.primary,
  },
});
