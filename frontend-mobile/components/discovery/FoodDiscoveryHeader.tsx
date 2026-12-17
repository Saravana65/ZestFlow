import React from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedSearchBar, DeliveryHeader } from '@/components/home';
import { colors, layout, spacing } from '@/theme';

export interface FoodDiscoveryHeaderProps {
  isFocused?: boolean;
  onSearchPress: () => void;
  onLocationPress?: () => void;
  onProfilePress?: () => void;
}

export function FoodDiscoveryHeader({
  isFocused = true,
  onSearchPress,
  onLocationPress,
  onProfilePress,
}: FoodDiscoveryHeaderProps) {
  return (
    <View style={styles.container}>
      <DeliveryHeader
        onLocationPress={onLocationPress}
        onProfilePress={onProfilePress}
      />
      <AnimatedSearchBar
        isActive={isFocused}
        onPress={onSearchPress}
        suggestions={[
          "Search 'Pure Veg' or 'Biryani'",
          "Search 'Meals under ₹99'",
          "Search 'Pizza' or 'Dosa'",
          'Search campus restaurants',
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background.primary,
    paddingHorizontal: layout.screenHorizontal,
    paddingBottom: spacing.md,
    gap: spacing.xs,
  },
});
