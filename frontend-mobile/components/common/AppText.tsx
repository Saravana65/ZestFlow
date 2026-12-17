import React from 'react';
import { Text, TextProps } from 'react-native';

import { colors, tabularNumsStyle, TypographyVariant, typographyVariants } from '@/theme';

export interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  color?: string;
  align?: 'left' | 'center' | 'right';
  tabularNums?: boolean;
}

export function AppText({
  variant = 'body',
  color = colors.text.primary,
  align = 'left',
  tabularNums = false,
  style,
  children,
  ...rest
}: AppTextProps) {
  return (
    <Text
      style={[
        typographyVariants[variant],
        { color, textAlign: align },
        tabularNums && tabularNumsStyle,
        style,
      ]}
      {...rest}
    >
      {children}
    </Text>
  );
}
