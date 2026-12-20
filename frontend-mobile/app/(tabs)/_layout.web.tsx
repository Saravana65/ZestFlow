import { Tabs } from 'expo-router';
import React from 'react';
import { useWindowDimensions } from 'react-native';

import { webBreakpoints } from '@/components/web';

/**
 * Web-only tab layout:
 * - On tablet/desktop (>= 640px), hides the mobile bottom tab bar because WebHeader
 *   provides the sticky Swiggy-inspired top navigation bar.
 * - On mobile web (< 640px), preserves the bottom tab bar.
 */
export default function WebTabsLayout() {
  const { width } = useWindowDimensions();
  const isTabletUp = width >= webBreakpoints.tablet;

  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={isTabletUp ? () => null : undefined}
    >
      <Tabs.Screen name="home" options={{ title: 'Home' }} />
      <Tabs.Screen name="food" options={{ title: 'Food' }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders' }} />
      <Tabs.Screen name="profile" options={{ title: 'Account' }} />
    </Tabs>
  );
}
