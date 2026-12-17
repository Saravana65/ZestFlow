import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { useAppTheme } from '@/hooks';
import { colors, radius, shadows, spacing } from '@/theme';

export interface AccountSectionProps {
  title: string;
  children: React.ReactNode;
}

export function AccountSection({ title, children }: AccountSectionProps) {
  const { palette, getCardDepthStyle } = useAppTheme();

  return (
    <View style={styles.wrapper}>
      <AppText variant="overline" color={palette.text.tertiary} style={styles.heading}>
        {title}
      </AppText>
      <View
        style={[
          styles.card,
          getCardDepthStyle('card'),
          {
            backgroundColor: palette.surface.card,
            borderColor: palette.border.subtle,
          },
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs,
  },
  heading: {
    paddingHorizontal: spacing.xs,
  },
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    overflow: 'hidden',
    ...shadows.sm,
  },
});
