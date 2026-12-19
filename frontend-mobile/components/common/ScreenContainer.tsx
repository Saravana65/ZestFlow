import { StatusBar, StatusBarStyle } from 'expo-status-bar';
import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import { Edge, SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '@/hooks/useAppTheme';
import { useResponsive } from '@/hooks/useResponsive';
import { layout, spacing } from '@/theme';

export interface ScreenContainerProps {
  children: React.ReactNode;
  scrollable?: boolean;
  edges?: Edge[];
  backgroundColor?: string;
  statusBarStyle?: StatusBarStyle;
  horizontalPadding?: boolean;
  keyboardAvoiding?: boolean;
  narrow?: boolean;
  maxWidth?: number;
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
}

export function ScreenContainer({
  children,
  scrollable = false,
  edges = ['top', 'left', 'right'],
  backgroundColor,
  statusBarStyle,
  horizontalPadding = true,
  keyboardAvoiding = true,
  narrow = false,
  maxWidth,
  contentContainerStyle,
  style,
}: ScreenContainerProps) {
  const { palette, isDark } = useAppTheme();
  const { isWide, contentMaxWidth, narrowMaxWidth, horizontalPadding: respPad } = useResponsive();
  const resolvedBg = backgroundColor ?? palette.background.primary;
  const resolvedStatusBar: StatusBarStyle = statusBarStyle ?? (isDark ? 'light' : 'dark');
  const paddingStyle = horizontalPadding
    ? { paddingHorizontal: isWide ? respPad : layout.screenHorizontal }
    : undefined;
  const resolvedMaxWidth = maxWidth ?? (narrow ? narrowMaxWidth : contentMaxWidth);
  const wideFrameStyle: ViewStyle | undefined = isWide
    ? { maxWidth: resolvedMaxWidth, width: '100%', alignSelf: 'center' }
    : undefined;

  const body = scrollable ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        styles.scrollContent,
        paddingStyle,
        wideFrameStyle,
        contentContainerStyle,
      ]}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, paddingStyle, wideFrameStyle, contentContainerStyle]}>{children}</View>
  );

  return (
    <SafeAreaView edges={edges} style={[styles.flex, { backgroundColor: resolvedBg }, style]}>
      <StatusBar style={resolvedStatusBar} />
      {keyboardAvoiding ? (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {body}
        </KeyboardAvoidingView>
      ) : (
        body
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: spacing.xxl,
  },
});
