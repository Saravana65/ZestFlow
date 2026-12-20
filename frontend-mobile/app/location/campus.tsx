import { ConnectedLocationPicker } from '@/components/connected/ConnectedLocationPicker';
import { useConnectionStore } from '@/stores/useConnectionStore';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AnimatedPressable,
  AppText,
  CampusLocationCard,
  LocationConfirmationSheet,
  LocationHeader,
  ScreenContainer,
} from '@/components';
import { useHaptics } from '@/hooks';
import { CampusLocation, CampusLocationCategory } from '@/models';
import { demoRepository } from '@/services';
import { useAppStore, useLocationStore } from '@/stores';
import { colors, radius, spacing } from '@/theme';

export default function CampusLocationsScreen() {
  const connected = useConnectionStore(s => s.operatingMode === "connected");
  return connected ? <ConnectedLocationPicker /> : <LegacyScreen />;
}

function LegacyScreen() {
  const haptics = useHaptics();
  const completeFirstLaunch = useAppStore((s) => s.completeFirstLaunch);
  const { selectedLocation, confirmLocation } = useLocationStore();

  const [activeCategory, setActiveCategory] = useState<CampusLocationCategory | undefined>(
    undefined,
  );
  const [pendingLocation, setPendingLocation] = useState<CampusLocation | null>(null);

  const categories = demoRepository.getCampusCategories();
  const locations = useMemo(
    () => demoRepository.getLocationsByCategory(activeCategory),
    [activeCategory],
  );

  const handleConfirm = (location: CampusLocation) => {
    confirmLocation(location);
    completeFirstLaunch();
    setPendingLocation(null);
    router.replace('/(tabs)/home');
  };

  return (
    <ScreenContainer scrollable backgroundColor={colors.background.primary}>
      <LocationHeader
        title="Campus & Hostel Gates"
        subtitle="Fictional demonstration drop points"
        showBackButton
        onBackPress={() => router.back()}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        <AnimatedPressable
          onPress={() => {
            haptics.selection();
            setActiveCategory(undefined);
          }}
          style={[styles.filterChip, !activeCategory && styles.filterChipActive]}
        >
          <AppText
            variant="captionBold"
            color={!activeCategory ? colors.text.inverse : colors.text.secondary}
          >
            All
          </AppText>
        </AnimatedPressable>

        {categories.map((cat) => {
          const selected = activeCategory === cat.key;
          return (
            <AnimatedPressable
              key={cat.key}
              onPress={() => {
                haptics.selection();
                setActiveCategory(cat.key);
              }}
              style={[styles.filterChip, selected && styles.filterChipActive]}
            >
              <AppText
                variant="captionBold"
                color={selected ? colors.text.inverse : colors.text.secondary}
              >
                {cat.label}
              </AppText>
            </AnimatedPressable>
          );
        })}
      </ScrollView>

      <View style={styles.list}>
        {locations.map((loc) => (
          <CampusLocationCard
            key={loc.id}
            location={loc}
            isSelected={selectedLocation?.id === loc.id}
            onPress={(item) => {
              haptics.selection();
              setPendingLocation(item);
            }}
          />
        ))}
      </View>

      <LocationConfirmationSheet
        visible={pendingLocation !== null}
        location={pendingLocation}
        onClose={() => setPendingLocation(null)}
        onChangeLocation={() => setPendingLocation(null)}
        onConfirm={handleConfirm}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  filterRow: {
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.background.secondary,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  filterChipActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  list: {
    gap: spacing.md,
  },
});
