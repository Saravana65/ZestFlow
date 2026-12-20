import { ConnectedLocationPicker } from '@/components/connected/ConnectedLocationPicker';
import { useConnectionStore } from '@/stores/useConnectionStore';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import {
  AnimatedPressable,
  AppText,
  LocationHeader,
  AppButton,
  LocationSearchBar,
  ScreenContainer,
  StickyActionBar,
} from '@/components';
import { useAppTheme, useHaptics } from '@/hooks';
import { CampusLocation, GeoCoordinate } from '@/models';
import {
  AddressCandidate,
  createPlacesSessionToken,
  demoRepository,
  fetchDeviceCurrentLocation,
  isValidGeoCoordinate,
  reverseGeocodeCoordinate,
  searchRealAddresses,
} from '@/services';
import { useAppStore, useLocationStore } from '@/stores';
import { iconSizes, radius, spacing } from '@/theme';

const DEFAULT_CAMPUS_COORD: GeoCoordinate = {
  latitude: 12.9716,
  longitude: 77.5946,
};

const ADDRESS_LABELS = ['Hostel', 'Home', 'Campus', 'Other'] as const;

export default function RealLocationPickerScreen() {
  const connected = useConnectionStore(s => s.operatingMode === "connected");
  return connected ? <ConnectedLocationPicker /> : <LegacyScreen />;
}

function LegacyScreen() {
  const { palette } = useAppTheme();
  const haptics = useHaptics();
  const completeFirstLaunch = useAppStore((s) => s.completeFirstLaunch);
  const { selectedLocation, confirmLocation, setPermissionStatus } = useLocationStore();

  const initialCoord: GeoCoordinate =
    typeof selectedLocation?.latitude === 'number' &&
    typeof selectedLocation?.longitude === 'number' &&
    isValidGeoCoordinate({
      latitude: selectedLocation.latitude,
      longitude: selectedLocation.longitude,
    })
      ? { latitude: selectedLocation.latitude, longitude: selectedLocation.longitude }
      : DEFAULT_CAMPUS_COORD;

  const [center, setCenter] = useState<GeoCoordinate>(initialCoord);
  const [accuracyMeters, setAccuracyMeters] = useState<number | undefined>();
  const [locating, setLocating] = useState(false);
  const [gpsStatusMessage, setGpsStatusMessage] = useState<string | undefined>();

  const [searchQuery, setSearchQuery] = useState('');
  const [externalResults, setExternalResults] = useState<AddressCandidate[]>([]);
  const [searchNotice, setSearchNotice] = useState<string | undefined>();
  const [resolvedAddress, setResolvedAddress] = useState<string | undefined>();
  const [reverseGeoNotice, setReverseGeoNotice] = useState<string | undefined>();

  const [houseFlat, setHouseFlat] = useState('');
  const [landmark, setLandmark] = useState('');
  const [addressLabel, setAddressLabel] = useState<(typeof ADDRESS_LABELS)[number]>('Hostel');

  const sessionTokenRef = useRef(createPlacesSessionToken());
  const localMatches = useMemo(
    () => (searchQuery.trim().length >= 2 ? demoRepository.searchLocations(searchQuery).slice(0, 4) : []),
    [searchQuery],
  );

  // Debounced address search with AbortController cancellation
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setExternalResults([]);
      setSearchNotice(undefined);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchRealAddresses(trimmed, sessionTokenRef.current, controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          setExternalResults(res.results);
          setSearchNotice(res.reason);
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setExternalResults([]);
          }
        });
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  // Debounced reverse geocoding when map center updates
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      reverseGeocodeCoordinate(center, controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          if (res.status === 'ok' && res.formattedAddress) {
            setResolvedAddress(res.formattedAddress);
            setReverseGeoNotice(undefined);
          } else {
            setResolvedAddress(undefined);
            setReverseGeoNotice(res.reason);
          }
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setResolvedAddress(undefined);
          }
        });
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [center]);

  const handleUseCurrentLocation = async () => {
    setLocating(true);
    setGpsStatusMessage(undefined);
    const result = await fetchDeviceCurrentLocation();
    setLocating(false);
    setPermissionStatus(result.status);

    if (
      result.location &&
      typeof result.location.latitude === 'number' &&
      typeof result.location.longitude === 'number'
    ) {
      haptics.selection();
      setCenter({
        latitude: result.location.latitude,
        longitude: result.location.longitude,
      });
      setAccuracyMeters(result.accuracyMeters);
      setGpsStatusMessage(
        result.accuracyMeters
          ? `GPS locked (±${result.accuracyMeters} m accuracy)`
          : 'GPS coordinates acquired',
      );
    } else if (result.errorMessage) {
      setGpsStatusMessage(result.errorMessage);
    }
  };

  const handleConfirm = () => {
    if (!isValidGeoCoordinate(center)) {
      setGpsStatusMessage('Invalid coordinates selected.');
      return;
    }

    haptics.success();
    const finalLocation: CampusLocation = {
      id: `loc-map-${center.latitude}-${center.longitude}`,
      label: houseFlat.trim()
        ? `${addressLabel} • ${houseFlat.trim()}`
        : `${addressLabel} Pin Location`,
      category: 'device_gps',
      categoryLabel: resolvedAddress ? 'Selected address' : 'Selected coordinates',
      campusId: 'map-pin',
      campusName: resolvedAddress ?? `Lat ${center.latitude}, Lng ${center.longitude}`,
      buildingOrGate: houseFlat.trim() || `Lat ${center.latitude}, Lng ${center.longitude}`,
      landmark: landmark.trim() || reverseGeoNotice || 'Selected delivery point',
      latitude: center.latitude,
      longitude: center.longitude,
      isDemoData: !resolvedAddress,
    };

    confirmLocation(finalLocation);
    completeFirstLaunch();
    router.replace('/(tabs)/home');
  };

  return (
    <ScreenContainer edges={['top', 'bottom']} backgroundColor={palette.background.primary}>
      <LocationHeader
        title="Choose delivery location"
        subtitle="Search an address or use current GPS"
        showBackButton
        onBackPress={() => router.back()}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <LocationSearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search street, college, hostel, or landmark..."
        />

        {searchNotice ? (
          <AppText variant="caption" color={palette.text.tertiary} testID="address-search-notice">
            {searchNotice}
          </AppText>
        ) : null}

        {externalResults.length > 0 ? (
          <View style={styles.suggestionList}>
            {externalResults.map((cand) => (
              <AnimatedPressable
                key={cand.id}
                onPress={() => {
                  if (cand.coordinate && isValidGeoCoordinate(cand.coordinate)) {
                    setCenter(cand.coordinate);
                  }
                  setResolvedAddress(`${cand.title} — ${cand.subtitle}`);
                  setSearchQuery('');
                }}
                style={[
                  styles.suggestionRow,
                  {
                    backgroundColor: palette.surface.card,
                    borderColor: palette.border.subtle,
                  },
                ]}
              >
                <Ionicons name="location-outline" size={iconSizes.sm} color={palette.brand.primary} />
                <View style={styles.flexOne}>
                  <AppText variant="bodyMedium" color={palette.text.primary} numberOfLines={1}>
                    {cand.title}
                  </AppText>
                  <AppText variant="caption" color={palette.text.tertiary} numberOfLines={1}>
                    {cand.subtitle}
                  </AppText>
                </View>
              </AnimatedPressable>
            ))}
          </View>
        ) : null}

        {localMatches.length > 0 && externalResults.length === 0 ? (
          <View style={styles.suggestionList}>
            {localMatches.map((loc) => (
              <AnimatedPressable
                key={loc.id}
                onPress={() => {
                  if (typeof loc.latitude === 'number' && typeof loc.longitude === 'number') {
                    setCenter({ latitude: loc.latitude, longitude: loc.longitude });
                  }
                  setResolvedAddress(`${loc.label}, ${loc.campusName}`);
                  setSearchQuery('');
                }}
                style={[
                  styles.suggestionRow,
                  {
                    backgroundColor: palette.surface.card,
                    borderColor: palette.border.subtle,
                  },
                ]}
              >
                <Ionicons name="school-outline" size={iconSizes.sm} color={palette.brand.primary} />
                <View style={styles.flexOne}>
                  <AppText variant="bodyMedium" color={palette.text.primary} numberOfLines={1}>
                    {loc.label}
                  </AppText>
                  <AppText variant="caption" color={palette.text.tertiary} numberOfLines={1}>
                    {loc.buildingOrGate} • {loc.campusName}
                  </AppText>
                </View>
              </AnimatedPressable>
            ))}
          </View>
        ) : null}

        <AppButton label="Use current location" variant="secondary" loading={locating} onPress={handleUseCurrentLocation} />


        {gpsStatusMessage ? (
          <AppText
            variant="caption"
            color={accuracyMeters ? palette.status.success : palette.status.warning}
            testID="gps-status-message"
          >
            {gpsStatusMessage}
          </AppText>
        ) : null}

        <View
          style={[
            styles.previewCard,
            {
              backgroundColor: palette.surface.card,
              borderColor: palette.border.subtle,
            },
          ]}
        >
          <AppText variant="overline" color={palette.text.tertiary}>
            SELECTED PIN COORDINATES
          </AppText>
          <AppText variant="subtitle" color={palette.text.primary} testID="selected-coord-text">
            {resolvedAddress ?? `${center.latitude.toFixed(5)}, ${center.longitude.toFixed(5)}`}
          </AppText>
          <AppText variant="caption" color={palette.text.secondary}>
            Lat {center.latitude.toFixed(5)}, Lng {center.longitude.toFixed(5)}
            {accuracyMeters ? ` • ±${accuracyMeters} m` : ''}
          </AppText>
          {reverseGeoNotice && !resolvedAddress ? (
            <AppText variant="caption" color={palette.text.tertiary}>
              {reverseGeoNotice}
            </AppText>
          ) : null}
        </View>

        <View style={styles.formGroup}>
          <AppText variant="captionBold" color={palette.text.secondary}>
            House / Flat / Hostel Room
          </AppText>
          <TextInput
            value={houseFlat}
            onChangeText={setHouseFlat}
            placeholder="e.g. Room 204, Block B"
            placeholderTextColor={palette.text.tertiary}
            style={[
              styles.input,
              {
                backgroundColor: palette.surface.card,
                borderColor: palette.border.subtle,
                color: palette.text.primary,
              },
            ]}
            testID="picker-house-input"
          />

          <AppText variant="captionBold" color={palette.text.secondary}>
            Nearby Landmark (Optional)
          </AppText>
          <TextInput
            value={landmark}
            onChangeText={setLandmark}
            placeholder="e.g. Opposite Central Library Gate"
            placeholderTextColor={palette.text.tertiary}
            style={[
              styles.input,
              {
                backgroundColor: palette.surface.card,
                borderColor: palette.border.subtle,
                color: palette.text.primary,
              },
            ]}
            testID="picker-landmark-input"
          />

          <AppText variant="captionBold" color={palette.text.secondary}>
            Save As
          </AppText>
          <View style={styles.labelRow}>
            {ADDRESS_LABELS.map((lbl) => {
              const active = addressLabel === lbl;
              return (
                <AnimatedPressable
                  key={lbl}
                  onPress={() => setAddressLabel(lbl)}
                  style={[
                    styles.labelChip,
                    {
                      backgroundColor: active ? palette.surface.warmTint : palette.surface.card,
                      borderColor: active ? palette.brand.primary : palette.border.subtle,
                    },
                  ]}
                >
                  <AppText
                    variant="captionBold"
                    color={active ? palette.brand.primary : palette.text.secondary}
                  >
                    {lbl}
                  </AppText>
                </AnimatedPressable>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <StickyActionBar
        primaryLabel="Confirm Location"
        onPrimaryPress={handleConfirm}
        priceLabel={houseFlat.trim() ? `${addressLabel} • ${houseFlat.trim()}` : `${addressLabel} Pin`}
        subtitle={`${center.latitude.toFixed(4)}, ${center.longitude.toFixed(4)}`}
        testID="confirm-map-location-bar"
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: spacing.base,
    gap: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  suggestionList: {
    gap: spacing.xs,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  previewCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 4,
  },
  formGroup: {
    gap: spacing.xs,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: 14,
  },
  labelRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: 2,
  },
  labelChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  flexOne: {
    flex: 1,
  },
});
