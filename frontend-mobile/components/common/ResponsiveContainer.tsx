import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { useResponsive } from '@/hooks/useResponsive';

export interface ResponsiveContainerProps {
  children: React.ReactNode;
  narrow?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Centers page content within responsive max-widths on tablet, laptop, and desktop
 * while remaining full-width on mobile viewports.
 */
export function ResponsiveContainer({
  children,
  narrow = false,
  style,
}: ResponsiveContainerProps) {
  const { isWide, contentMaxWidth, narrowMaxWidth } = useResponsive();
  const maxWidth = narrow ? narrowMaxWidth : contentMaxWidth;

  return (
    <View
      style={[
        styles.base,
        isWide ? { maxWidth, alignSelf: 'center', width: '100%' } : undefined,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    width: '100%',
  },
});
