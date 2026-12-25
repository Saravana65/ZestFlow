import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedPressable, AppText } from '@/components/common';
import { BottomSheet } from '@/components/feedback';
import { useHaptics } from '@/hooks';
import { MenuSectionData } from '@/services';
import { colors, iconSizes, radius, shadows, spacing } from '@/theme';

export interface FloatingMenuButtonProps {
  sections: MenuSectionData[];
  activeCategoryId?: string;
  hasStickyCart?: boolean;
  onSelectSection: (sectionIndex: number, categoryId: string) => void;
}

export function FloatingMenuButton({
  sections,
  activeCategoryId,
  hasStickyCart = false,
  onSelectSection,
}: FloatingMenuButtonProps) {
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const [open, setOpen] = useState(false);

  if (sections.length === 0) return null;

  const bottomOffset = (hasStickyCart ? 78 : 16) + Math.max(insets.bottom, spacing.xs);

  return (
    <>
      <View style={[styles.fabWrap, { bottom: bottomOffset }]} pointerEvents="box-none">
        <AnimatedPressable
          onPress={() => {
            haptics.light();
            setOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Open menu categories"
          style={styles.fab}
        >
          <Ionicons name="restaurant-outline" size={iconSizes.sm} color={colors.text.inverse} />
          <AppText variant="button" color={colors.text.inverse}>
            MENU
          </AppText>
        </AnimatedPressable>
      </View>

      <BottomSheet visible={open} onClose={() => setOpen(false)} title="Menu Categories">
        <ScrollView style={styles.sheetList} showsVerticalScrollIndicator={false}>
          {sections.map((section, idx) => {
            const isActive = section.categoryId === activeCategoryId;
            return (
              <AnimatedPressable
                key={section.categoryId}
                onPress={() => {
                  haptics.selection();
                  setOpen(false);
                  onSelectSection(idx, section.categoryId);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Jump to ${section.title}, ${section.data.length} items`}
                style={[styles.row, isActive && styles.rowActive]}
              >
                <AppText
                  variant={isActive ? 'title' : 'subtitle'}
                  color={isActive ? colors.brand.primary : colors.text.primary}
                >
                  {section.title}
                </AppText>
                <AppText
                  variant="captionBold"
                  color={isActive ? colors.brand.primary : colors.text.tertiary}
                >
                  {section.data.length}
                </AppText>
              </AnimatedPressable>
            );
          })}
        </ScrollView>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  fabWrap: {
    position: 'absolute',
    right: spacing.base,
    zIndex: 20,
  },
  fab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.brand.secondary,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    ...shadows.floating,
  },
  sheetList: {
    maxHeight: 320,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  rowActive: {
    backgroundColor: colors.brand.primaryTint,
  },
});
