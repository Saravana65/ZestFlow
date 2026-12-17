import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedSegmentedControl } from '@/components/motion';
import { SearchTab } from '@/models';
import { colors, spacing } from '@/theme';

export interface SearchResultTabsProps {
  activeTab: SearchTab;
  restaurantCount: number;
  dishCount: number;
  onSelectTab: (tab: SearchTab) => void;
}

export function SearchResultTabs({
  activeTab,
  restaurantCount,
  dishCount,
  onSelectTab,
}: SearchResultTabsProps) {
  return (
    <View style={styles.container}>
      <AnimatedSegmentedControl
        options={[
          { key: 'restaurants', label: `Restaurants (${restaurantCount})` },
          { key: 'dishes', label: `Dishes (${dishCount})` },
        ]}
        selectedKey={activeTab}
        onSelect={(key) => onSelectTab(key as SearchTab)}
        testIDPrefix="search-tab"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    backgroundColor: colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.subtle,
  },
});
