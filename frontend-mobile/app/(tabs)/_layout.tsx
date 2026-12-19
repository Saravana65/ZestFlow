import { Tabs } from 'expo-router';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedIconTransition } from '@/components/motion';
import { useAppTheme, useHaptics, useResponsive } from '@/hooks';
import { colors, iconPairings, iconSizes, layout, shadows, typographyVariants } from '@/theme';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { palette } = useAppTheme();
  const { isWide } = useResponsive();

  return (
    <Tabs
      screenListeners={{
        tabPress: () => {
          haptics.selection();
        },
      }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.brand.primary,
        tabBarInactiveTintColor: palette.text.tertiary,
        tabBarLabelStyle: typographyVariants.badge,
        tabBarStyle: {
          backgroundColor: palette.surface.card,
          borderTopColor: palette.border.subtle,
          borderTopWidth: 1,
          height: layout.bottomTabHeight + Math.max(insets.bottom, 6),
          paddingBottom: Math.max(insets.bottom, 8),
          paddingTop: 6,
          ...(isWide
            ? {
                maxWidth: 720,
                width: '100%',
                alignSelf: 'center',
                borderRadius: 20,
                marginBottom: 8,
                borderWidth: 1,
                borderColor: palette.border.subtle,
              }
            : undefined),
          ...shadows.sm,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <AnimatedIconTransition
              active={focused}
              activeName={iconPairings.homeTab.active}
              inactiveName={iconPairings.homeTab.inactive}
              size={iconSizes.md}
              activeColor={typeof color === 'string' ? color : colors.brand.primary}
              inactiveColor={typeof color === 'string' ? color : colors.text.tertiary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="food"
        options={{
          title: 'Food',
          tabBarIcon: ({ color, focused }) => (
            <AnimatedIconTransition
              active={focused}
              activeName={iconPairings.foodTab.active}
              inactiveName={iconPairings.foodTab.inactive}
              size={iconSizes.md}
              activeColor={typeof color === 'string' ? color : colors.brand.primary}
              inactiveColor={typeof color === 'string' ? color : colors.text.tertiary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          tabBarIcon: ({ color, focused }) => (
            <AnimatedIconTransition
              active={focused}
              activeName={iconPairings.ordersTab.active}
              inactiveName={iconPairings.ordersTab.inactive}
              size={iconSizes.md}
              activeColor={typeof color === 'string' ? color : colors.brand.primary}
              inactiveColor={typeof color === 'string' ? color : colors.text.tertiary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <AnimatedIconTransition
              active={focused}
              activeName={iconPairings.profileTab.active}
              inactiveName={iconPairings.profileTab.inactive}
              size={iconSizes.md}
              activeColor={typeof color === 'string' ? color : colors.brand.primary}
              inactiveColor={typeof color === 'string' ? color : colors.text.tertiary}
            />
          ),
        }}
      />
    </Tabs>
  );
}
