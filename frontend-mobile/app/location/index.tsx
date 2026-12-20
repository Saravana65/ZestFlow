import { ConnectedLocationPicker } from '@/components/connected/ConnectedLocationPicker';
import { useConnectionStore } from '@/stores/useConnectionStore';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  AnimatedPressable,
  AppText,
  CampusLocationCard,
  CurrentLocationButton,
  DeliveryLoader,
  LocationConfirmationSheet,
  LocationHeader,
  LocationResultCard,
  LocationSearchBar,
  ScreenContainer,
  SectionHeader,
} from '@/components';
import { useHaptics } from '@/hooks';
import { CampusLocation } from '@/models';
import { demoRepository, fetchDeviceCurrentLocation } from '@/services';
import { useAppStore, useLocationStore } from '@/stores';
import { colors, iconSizes, radius, spacing } from '@/theme';

export default function LocationSelectionScreen() {
  const connected = useConnectionStore(s => s.operatingMode === "connected");
  return connected ? <ConnectedLocationPicker /> : <LegacyScreen />;
}

function LegacyScreen() {
  const haptics = useHaptics();
  const hasCompletedFirstLaunch = useAppStore((s) => s.hasCompletedFirstLaunch);
  const completeFirstLaunch = useAppStore((s) => s.completeFirstLaunch);

  const {
    selectedLocation,
    savedLocations,
    recentLocations,
    permissionStatus,
    confirmLocation,
    toggleSavedLocation,
    isLocationSaved,
    setPermissionStatus,
  } = useLocationStore();

  const [locating, setLocating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | undefined>();
  const [pendingLocation, setPendingLocation] = useState<CampusLocation | null>(null);

  const campusPreview = demoRepository.getCampusLocations().slice(0, 3);
  const [canGoBack, setCanGoBack] = useState(false);

  React.useEffect(() => {
    try {
      setCanGoBack(hasCompletedFirstLaunch && router.canGoBack());
    } catch {
      setCanGoBack(false);
    }
  }, [hasCompletedFirstLaunch]);

  const handleUseCurrentLocation = async () => {
    setLocating(true);
    setStatusMessage(undefined);
    const result = await fetchDeviceCurrentLocation();
    setLocating(false);
    setPermissionStatus(result.status);

    if (result.location) {
      haptics.selection();
      setPendingLocation(result.location);
    } else if (result.errorMessage) {
      setStatusMessage(result.errorMessage);
    }
  };

  const handleSelectCandidate = (location: CampusLocation) => {
    haptics.selection();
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
        title="Select a delivery location"
        subtitle="Demo campus & hostel drop points"
        showBackButton={canGoBack}
        onBackPress={() => router.back()}
      />

      <View style={styles.section}>
        <LocationSearchBar
          readOnly
          placeholder="Search campus gate, hostel or block"
          onPress={() => router.push('/location/search')}
        />
      </View>

      <View style={styles.section}>
        <CurrentLocationButton
          loading={locating}
          permissionStatus={permissionStatus}
          statusMessage={statusMessage}
          onPress={handleUseCurrentLocation}
        />
        {locating ? (
          <DeliveryLoader message="Bringing your favourites closer" />
        ) : null}
      </View>

      <AnimatedPressable
        onPress={() => router.push('/location/picker')}
        hapticFeedback
        accessibilityRole="button"
        accessibilityLabel="Find delivery location"
        style={styles.campusBanner}
        testID="open-map-picker-btn"
      >
        <View style={styles.campusBannerIcon}>
          <Ionicons name="map" size={iconSizes.md} color={colors.brand.primary} />
        </View>
        <View style={styles.campusBannerText}>
          <AppText variant="subtitle">Find a delivery address</AppText>
          <AppText variant="caption" color={colors.text.tertiary}>
            Search addresses or use your current location
          </AppText>
        </View>
        <Ionicons name="chevron-forward" size={iconSizes.sm} color={colors.text.secondary} />
      </AnimatedPressable>

      <AnimatedPressable
        onPress={() => router.push('/location/campus')}
        hapticFeedback
        accessibilityRole="button"
        accessibilityLabel="Browse all campus and hostel gates"
        style={styles.campusBanner}
      >
        <View style={styles.campusBannerIcon}>
          <Ionicons name="school" size={iconSizes.md} color={colors.brand.primary} />
        </View>
        <View style={styles.campusBannerText}>
          <AppText variant="subtitle">Browse Campus & Hostel Gates</AppText>
          <AppText variant="caption" color={colors.text.tertiary}>
            Hostels, main gates, academic blocks, library & sports complex
          </AppText>
        </View>
        <Ionicons name="chevron-forward" size={iconSizes.sm} color={colors.text.secondary} />
      </AnimatedPressable>

      {savedLocations.length > 0 ? (
        <View style={styles.sectionGroup}>
          <SectionHeader title="Saved Addresses" subtitle="Demonstration campus presets" />
          {savedLocations.map((loc) => (
            <LocationResultCard
              key={loc.id}
              location={loc}
              isSelected={selectedLocation?.id === loc.id}
              isSaved
              onSelect={handleSelectCandidate}
              onToggleSave={toggleSavedLocation}
            />
          ))}
        </View>
      ) : null}

      {recentLocations.length > 0 ? (
        <View style={styles.sectionGroup}>
          <SectionHeader title="Recent Locations" />
          {recentLocations.map((loc) => (
            <LocationResultCard
              key={`recent-${loc.id}`}
              location={loc}
              isSelected={selectedLocation?.id === loc.id}
              isSaved={isLocationSaved(loc.id)}
              onSelect={handleSelectCandidate}
              onToggleSave={toggleSavedLocation}
            />
          ))}
        </View>
      ) : null}

      <View style={styles.sectionGroup}>
        <SectionHeader
          title="Popular Campus Drop Points"
          actionLabel="View all"
          onActionPress={() => router.push('/location/campus')}
        />
        {campusPreview.map((loc) => (
          <CampusLocationCard
            key={`preview-${loc.id}`}
            location={loc}
            isSelected={selectedLocation?.id === loc.id}
            onPress={handleSelectCandidate}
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
  section: {
    marginTop: spacing.base,
  },
  campusBanner: {
    marginTop: spacing.base,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    backgroundColor: colors.surface.muted,
  },
  campusBannerIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.brand.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  campusBannerText: {
    flex: 1,
    gap: spacing.xxs,
  },
  sectionGroup: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
});
