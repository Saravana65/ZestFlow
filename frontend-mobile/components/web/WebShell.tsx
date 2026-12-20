import React from 'react';
import { ScrollView, StyleProp, StyleSheet, View, ViewStyle, useWindowDimensions } from 'react-native';

import { useAppTheme } from '@/hooks/useAppTheme';
import { WebFooter } from './WebFooter';
import { WebHeader } from './WebHeader';
import { getWebHorizontalPadding, webBreakpoints, webLayout } from './WebTokens';

interface WebShellProps {
  children: React.ReactNode;
  maxWidth?: number;
  scrollable?: boolean;
  showFooter?: boolean;
  backgroundColor?: string;
  contentStyle?: StyleProp<ViewStyle>;
  stickySubheader?: React.ReactNode;
}

export function WebShell({
  children,
  maxWidth = webLayout.maxWidthWide,
  scrollable = true,
  showFooter = true,
  backgroundColor,
  contentStyle,
  stickySubheader,
}: WebShellProps) {
  const { width } = useWindowDimensions();
  const { palette } = useAppTheme();
  const horizontalPadding = getWebHorizontalPadding(width);
  const isTabletUp = width >= webBreakpoints.tablet;
  const resolvedBg = backgroundColor ?? palette.background.primary;

  const containerInner = (
    <View
      style={[
        styles.container,
        {
          maxWidth,
          paddingHorizontal: horizontalPadding,
        },
        contentStyle,
      ]}
    >
      {children}
    </View>
  );

  if (!scrollable) {
    return (
      <View style={[styles.root, { backgroundColor: resolvedBg }]}>
        <WebHeader />
        {stickySubheader}
        <View style={styles.flex}>{containerInner}</View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: resolvedBg }]}>
      <WebHeader />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[
          styles.scrollContent,
          !isTabletUp && styles.mobileBottomPad,
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {stickySubheader}
        {containerInner}
        {showFooter ? <WebFooter /> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    minHeight: '100%',
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  container: {
    width: '100%',
    alignSelf: 'center',
    paddingTop: 24,
  },
  mobileBottomPad: {
    paddingBottom: 88,
  },
});
