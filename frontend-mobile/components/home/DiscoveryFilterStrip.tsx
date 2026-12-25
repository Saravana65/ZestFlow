import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AnimatedPressable, AppText } from '@/components/common';
import { ElasticScrollContainer, MaskedEdgeContainer } from '@/components/motion';
import { useAppTheme, useHaptics } from '@/hooks';
import { iconSizes, layout, radius, spacing } from '@/theme';

export type DiscoveryFilterKey =
  | 'all'
  | 'budget'
  | 'offers'
  | 'quick'
  | 'campus_picks'
  | 'premium'
  | 'under_200';

export interface DiscoveryFilterStripProps {
  selectedKey: DiscoveryFilterKey;
  onSelect: (key: DiscoveryFilterKey) => void;
}

const FILTER_OPTIONS: Array<{
  key: DiscoveryFilterKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { key: 'all', label: 'All', icon: 'apps-outline' },
  { key: 'budget', label: 'Budget Meals', icon: 'wallet-outline' },
  { key: 'offers', label: 'Offers', icon: 'pricetag-outline' },
  { key: 'quick', label: 'Quick Meals', icon: 'flash-outline' },
  { key: 'campus_picks', label: 'Campus Picks', icon: 'school-outline' },
  { key: 'premium', label: 'Premium Meals', icon: 'sparkles-outline' },
  { key: 'under_200', label: 'Under ₹200', icon: 'cash-outline' },
];

export function DiscoveryFilterStrip({
  selectedKey,
  onSelect,
}: DiscoveryFilterStripProps) {
  const { palette } = useAppTheme();
  const { selection } = useHaptics();

  return (
    <MaskedEdgeContainer fadeWidth={18}>
      <ElasticScrollContainer direction="horizontal">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
          testID="discovery-filter-strip"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = selectedKey === opt.key;
            return (
              <AnimatedPressable
                key={opt.key}
                onPress={() => {
                  selection();
                  onSelect(opt.key);
                }}
                hapticFeedback
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                testID={`discovery-filter-${opt.key}`}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? palette.surface.warmTint : palette.surface.card,
                    borderColor: active ? palette.brand.primary : palette.border.default,
                  },
                ]}
              >
                <Ionicons
                  name={opt.icon}
                  size={iconSizes.xs}
                  color={active ? palette.brand.primary : palette.text.secondary}
                />
                <AppText
                  variant="captionBold"
                  color={active ? palette.brand.primary : palette.text.primary}
                >
                  {opt.label}
                </AppText>
              </AnimatedPressable>
            );
          })}
        </ScrollView>
      </ElasticScrollContainer>
    </MaskedEdgeContainer>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: layout.screenHorizontal,
    gap: spacing.xs,
    paddingVertical: spacing.xxs,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    minHeight: 36,
  },
});
