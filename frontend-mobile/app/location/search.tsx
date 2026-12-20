import { ConnectedLocationPicker } from '@/components/connected/ConnectedLocationPicker';
import { useConnectionStore } from '@/stores/useConnectionStore';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import {
  AnimatedPressable,
  AppButton,
  AppText,
  LocationConfirmationSheet,
  LocationHeader,
  LocationResultCard,
  LocationSearchBar,
  ScreenContainer,
  SectionHeader,
} from '@/components';
import { useHaptics } from '@/hooks';
import { CampusLocation } from '@/models';
import { demoRepository } from '@/services';
import { useAppStore, useLocationStore } from '@/stores';
import { colors, iconSizes, radius, spacing } from '@/theme';

export default function LocationSearchScreen() {
  const connected = useConnectionStore(s => s.operatingMode === "connected");
  return connected ? <ConnectedLocationPicker /> : <LegacyScreen />;
}

function LegacyScreen() {
  const haptics = useHaptics();
  const completeFirstLaunch = useAppStore((s) => s.completeFirstLaunch);
  const {
    selectedLocation,
    recentSearches,
    addRecentSearch,
    clearRecentSearches,
    confirmLocation,
    toggleSavedLocation,
    isLocationSaved,
  } = useLocationStore();

  const [query, setQuery] = useState('');
  const [pendingLocation, setPendingLocation] = useState<CampusLocation | null>(null);

  const suggestions = demoRepository.getLocationSearchSuggestions();
  const results = useMemo(() => demoRepository.searchLocations(query), [query]);

  const handleSelectResult = (location: CampusLocation) => {
    Keyboard.dismiss();
    haptics.selection();
    if (query.trim().length > 0) {
      addRecentSearch(query.trim());
    }
    setPendingLocation(location);
  };

  const handleConfirm = (location: CampusLocation) => {
    confirmLocation(location);
    completeFirstLaunch();
    setPendingLocation(null);
    router.replace('/(tabs)/home');
  };

  return (
    <ScreenContainer scrollable backgroundColor={colors.background.primary}>
      <LocationHeader
        title="Search delivery location"
        subtitle="Local demonstration campus directory"
        showBackButton
        onBackPress={() => router.back()}
      />

      <View style={styles.searchWrap}>
        <LocationSearchBar
          value={query}
          onChangeText={setQuery}
          autoFocus
          placeholder="Type hostel, gate, library, or block..."
        />
      </View>

      {query.trim().length === 0 ? (
        <View style={styles.discoveryWrap}>
          {recentSearches.length > 0 ? (
            <View style={styles.group}>
              <SectionHeader
                title="Recent Searches"
                actionLabel="Clear"
                onActionPress={clearRecentSearches}
              />
              <View style={styles.chipWrap}>
                {recentSearches.map((term) => (
                  <AnimatedPressable
                    key={term}
                    onPress={() => setQuery(term)}
                    hapticFeedback
                    style={styles.chip}
                  >
                    <Ionicons name="time-outline" size={iconSizes.xs} color={colors.text.secondary} />
                    <AppText variant="captionBold" color={colors.text.secondary}>
                      {term}
                    </AppText>
                  </AnimatedPressable>
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.group}>
            <SectionHeader title="Suggested Campus Queries" />
            <View style={styles.chipWrap}>
              {suggestions.map((item) => (
                <AnimatedPressable
                  key={item}
                  onPress={() => setQuery(item)}
                  hapticFeedback
                  style={styles.chip}
                >
                  <Ionicons name="search" size={iconSizes.xs} color={colors.brand.primary} />
                  <AppText variant="captionBold" color={colors.text.primary}>
                    {item}
                  </AppText>
                </AnimatedPressable>
              ))}
            </View>
          </View>
        </View>
      ) : results.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="location-outline" size={iconSizes.xxl} color={colors.text.tertiary} />
          <AppText variant="title" align="center">
            No matching campus locations
          </AppText>
          <AppText variant="bodySmall" color={colors.text.secondary} align="center">
            No demo locations matched "{query.trim()}". Try searching for Hostel, Gate, or Library.
          </AppText>
          <AppButton
            label="Browse Campus & Hostel Gates"
            variant="outline"
            onPress={() => router.push('/location/campus')}
          />
        </View>
      ) : (
        <View style={styles.resultsList}>
          <SectionHeader
            title={`Matching Locations (${results.length})`}
            subtitle="Local demonstration data"
          />
          {results.map((loc) => (
            <LocationResultCard
              key={loc.id}
              location={loc}
              isSelected={selectedLocation?.id === loc.id}
              isSaved={isLocationSaved(loc.id)}
              onSelect={handleSelectResult}
              onToggleSave={toggleSavedLocation}
            />
          ))}
        </View>
      )}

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
  searchWrap: {
    marginTop: spacing.base,
  },
  discoveryWrap: {
    marginTop: spacing.lg,
    gap: spacing.lg,
  },
  group: {
    gap: spacing.sm,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.background.secondary,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  resultsList: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  emptyBox: {
    marginTop: spacing.xxl,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface.muted,
    alignItems: 'center',
    gap: spacing.sm,
  },
});
