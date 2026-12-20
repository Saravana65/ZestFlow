import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { colors, radius, spacing } from '@/theme';
import { getWebHorizontalPadding, webBreakpoints, webLayout } from './WebTokens';

export function WebFooter() {
  const { width } = useWindowDimensions();
  const isTabletUp = width >= webBreakpoints.tablet;
  const horizontalPadding = getWebHorizontalPadding(width);

  return (
    <View style={styles.footerRoot}>
      <View
        style={[
          styles.inner,
          {
            maxWidth: webLayout.maxWidthWide,
            paddingHorizontal: horizontalPadding,
          },
        ]}
      >
        <View style={[styles.columns, !isTabletUp && styles.columnsStacked]}>
          <View style={styles.brandCol}>
            <View style={styles.brandRow}>
              <View style={styles.logoMark}>
                <Ionicons name="flame" size={18} color={colors.text.inverse} />
              </View>
              <AppText variant="h3" color={colors.text.inverse} style={styles.brandName}>
                ZestFlow
              </AppText>
            </View>
            <AppText variant="bodySmall" color="#A0A4B0" style={styles.brandDesc}>
              Campus-first food delivery prototype featuring Intelligent Food Pooling, Timely
              Ordering for class breaks, and 48-hour Live-Pulse Kitchen Intelligence.
            </AppText>
            <AppText variant="caption" color="#6E7382">
              © 2026 ZestFlow Campus Logistics • Unofficial Hackathon Prototype
            </AppText>
          </View>

          <View style={styles.linkGroup}>
            <AppText variant="captionBold" color={colors.text.inverse} style={styles.colHeading}>
              Discover
            </AppText>
            <Pressable accessibilityRole="button" onPress={() => router.push('/home')}>
              <AppText variant="bodySmall" color="#B5B9C4">
                Campus Home
              </AppText>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push('/food')}>
              <AppText variant="bodySmall" color="#B5B9C4">
                All Restaurants
              </AppText>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push('/search')}>
              <AppText variant="bodySmall" color="#B5B9C4">
                Search Dishes
              </AppText>
            </Pressable>
          </View>

          <View style={styles.linkGroup}>
            <AppText variant="captionBold" color={colors.text.inverse} style={styles.colHeading}>
              Innovations
            </AppText>
            <Pressable accessibilityRole="button" onPress={() => router.push('/showcase/tracking-demo')}>
              <AppText variant="bodySmall" color="#B5B9C4">
                Live Map Tracking
              </AppText>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push('/showcase/live-pulse-demo')}>
              <AppText variant="bodySmall" color="#B5B9C4">
                48h Live-Pulse Reviews
              </AppText>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push('/orders')}>
              <AppText variant="bodySmall" color="#B5B9C4">
                Timely & Pooled Orders
              </AppText>
            </Pressable>
          </View>

          <View style={styles.linkGroup}>
            <AppText variant="captionBold" color={colors.text.inverse} style={styles.colHeading}>
              Support
            </AppText>
            <Pressable accessibilityRole="button" onPress={() => router.push('/help')}>
              <AppText variant="bodySmall" color="#B5B9C4">
                Help & FAQs
              </AppText>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push('/addresses')}>
              <AppText variant="bodySmall" color="#B5B9C4">
                Campus Gates
              </AppText>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push('/settings')}>
              <AppText variant="bodySmall" color="#B5B9C4">
                App Settings
              </AppText>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footerRoot: {
    width: '100%',
    backgroundColor: '#02060C',
    paddingVertical: 44,
    marginTop: 48,
  },
  inner: {
    width: '100%',
    alignSelf: 'center',
  },
  columns: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 32,
    flexWrap: 'wrap',
  },
  columnsStacked: {
    flexDirection: 'column',
  },
  brandCol: {
    maxWidth: 320,
    gap: spacing.sm,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  logoMark: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontWeight: '800',
  },
  brandDesc: {
    lineHeight: 20,
  },
  linkGroup: {
    gap: 10,
    minWidth: 140,
  },
  colHeading: {
    fontWeight: '700',
    marginBottom: 4,
  },
});
