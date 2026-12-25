import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { useAppTheme, useHaptics } from '@/hooks';
import { getConcentricRadius, iconSizes, layout, radius, spacing } from '@/theme';

export type ZestFlowServiceTab = 'food' | 'campus_pool' | 'schedule' | 'offers';

export interface CurvedServiceTabsProps {
  activeTab: ZestFlowServiceTab;
  onSelectTab: (tab: ZestFlowServiceTab) => void;
}

const SERVICE_TABS: Array<{
  key: ZestFlowServiceTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}> = [
  { key: 'food', label: 'Food', icon: 'fast-food-outline', activeIcon: 'fast-food' },
  { key: 'campus_pool', label: 'Campus Pool', icon: 'people-outline', activeIcon: 'people' },
  { key: 'schedule', label: 'Schedule', icon: 'time-outline', activeIcon: 'time' },
  { key: 'offers', label: 'Offers', icon: 'pricetag-outline', activeIcon: 'pricetag' },
];

/**
 * Curved service navigation tabs connecting directly to real ZestFlow discovery
 * and logistics experiences (Food, Campus Pool, Schedule, Offers).
 */
export function CurvedServiceTabs({
  activeTab,
  onSelectTab,
}: CurvedServiceTabsProps) {
  const { palette } = useAppTheme();
  const { selection } = useHaptics();
  const outerR = radius.xl;
  const innerR = getConcentricRadius(outerR, 6);

  return (
    <View style={styles.wrapper} testID="curved-service-tabs">
      <View
        style={[
          styles.row,
          {
            backgroundColor: palette.surface.interactive,
            borderRadius: outerR,
            borderColor: palette.border.subtle,
          },
        ]}
      >
        {SERVICE_TABS.map((tab) => {
          const isSelected = activeTab === tab.key;
          return (
            <AnimatedPressable
              key={tab.key}
              onPress={() => {
                selection();
                onSelectTab(tab.key);
              }}
              hapticFeedback
              accessibilityRole="tab"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${tab.label} service`}
              testID={`service-tab-${tab.key}`}
              style={[
                styles.tab,
                { borderRadius: innerR },
                isSelected && [
                  styles.tabSelected,
                  {
                    backgroundColor: palette.surface.card,
                    borderColor: palette.border.accent,
                  },
                ],
              ]}
            >
              <Ionicons
                name={isSelected ? tab.activeIcon : tab.icon}
                size={iconSizes.md}
                color={isSelected ? palette.brand.primary : palette.text.tertiary}
              />
              <AppText
                variant="badge"
                color={isSelected ? palette.brand.primary : palette.text.secondary}
                numberOfLines={1}
              >
                {tab.label}
              </AppText>
              {isSelected ? (
                <View style={[styles.activeArc, { backgroundColor: palette.brand.primary }]} />
              ) : null}
            </AnimatedPressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: layout.screenHorizontal,
    paddingBottom: spacing.xs,
  },
  row: {
    flexDirection: 'row',
    padding: 4,
    gap: 4,
    borderWidth: 1,
  },
  tab: {
    flex: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs,
    paddingHorizontal: 4,
    gap: 3,
    position: 'relative',
  },
  tabSelected: {
    borderWidth: 1,
  },
  activeArc: {
    position: 'absolute',
    bottom: 2,
    width: 22,
    height: 3,
    borderRadius: 2,
  },
});
