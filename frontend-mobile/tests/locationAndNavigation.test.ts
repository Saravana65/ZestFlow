import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

import { useAccessibleMotion } from '@/animations';
import { demoRepository, fetchDeviceCurrentLocation } from '@/services';
import { resolveLaunchDestination, useAppStore, useLocationStore } from '@/stores';

const reanimated = require('react-native-reanimated');

describe('Phase 2: Launch State, Location Store & Permission Flows', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useAppStore.getState().resetFirstLaunch();
    useLocationStore.getState().resetLocationState();
    jest.clearAllMocks();
  });

  it('routes first-time users to /location and returning users with saved location to /(tabs)/home', () => {
    const sampleLoc = demoRepository.getCampusLocations()[0];

    expect(resolveLaunchDestination(false, null)).toBe('/location');
    expect(resolveLaunchDestination(false, sampleLoc)).toBe('/location');
    expect(resolveLaunchDestination(true, null)).toBe('/location');
    expect(resolveLaunchDestination(true, sampleLoc)).toBe('/(tabs)/home');
  });

  it('persists confirmed location, recent locations, and recent searches in useLocationStore', async () => {
    const campusLoc = demoRepository.getCampusLocations()[1];
    useLocationStore.getState().confirmLocation(campusLoc);
    useLocationStore.getState().addRecentSearch('Boys Hostel');
    useAppStore.getState().completeFirstLaunch();

    expect(useLocationStore.getState().selectedLocation?.id).toBe(campusLoc.id);
    expect(useLocationStore.getState().recentLocations[0].id).toBe(campusLoc.id);
    expect(useLocationStore.getState().recentSearches).toContain('Boys Hostel');
    expect(useAppStore.getState().hasCompletedFirstLaunch).toBe(true);

    const persistedLocationRaw = await AsyncStorage.getItem('zestflow-location-state');
    const persistedAppRaw = await AsyncStorage.getItem('zestflow-app-state');
    expect(persistedLocationRaw).toContain(campusLoc.id);
    expect(persistedAppRaw).toContain('"hasCompletedFirstLaunch":true');
  });

  it('searches campus locations locally and handles empty search results', () => {
    const hostelResults = demoRepository.searchLocations('Hostel');
    expect(hostelResults.length).toBeGreaterThanOrEqual(2);
    expect(hostelResults.every((item) => item.isDemoData)).toBe(true);

    const noResults = demoRepository.searchLocations('nonexistent-xyz-gate-999');
    expect(noResults).toHaveLength(0);
  });

  it('handles location permission granted, denied, permanently denied, and services disabled', async () => {
    // 1. Granted
    (Location.hasServicesEnabledAsync as jest.Mock).mockResolvedValueOnce(true);
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      status: 'undetermined',
      canAskAgain: true,
    });
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      status: 'granted',
      canAskAgain: true,
    });
    const granted = await fetchDeviceCurrentLocation();
    expect(granted.status).toBe('granted');
    expect(granted.location?.category).toBe('device_gps');
    expect(granted.location?.isDemoData).toBe(false);

    // 2. Denied (canAskAgain: true)
    (Location.hasServicesEnabledAsync as jest.Mock).mockResolvedValueOnce(true);
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      status: 'undetermined',
      canAskAgain: true,
    });
    (Location.requestForegroundPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      status: 'denied',
      canAskAgain: true,
    });
    const denied = await fetchDeviceCurrentLocation();
    expect(denied.status).toBe('denied');
    expect(denied.errorMessage).toBeTruthy();

    // 3. Permanently denied
    (Location.hasServicesEnabledAsync as jest.Mock).mockResolvedValueOnce(true);
    (Location.getForegroundPermissionsAsync as jest.Mock).mockResolvedValueOnce({
      status: 'denied',
      canAskAgain: false,
    });
    const permDenied = await fetchDeviceCurrentLocation();
    expect(permDenied.status).toBe('permanently_denied');

    // 4. Services disabled
    (Location.hasServicesEnabledAsync as jest.Mock).mockResolvedValueOnce(false);
    const disabled = await fetchDeviceCurrentLocation();
    expect(disabled.status).toBe('services_disabled');
  });

  it('respects OS reduced-motion preference in motion helper', () => {
    (reanimated.useReducedMotion as jest.Mock).mockReturnValueOnce(true);
    expect(useAccessibleMotion({ somePreset: true })).toBeUndefined();

    (reanimated.useReducedMotion as jest.Mock).mockReturnValueOnce(false);
    expect(useAccessibleMotion({ somePreset: true })).toEqual({ somePreset: true });
  });
});
