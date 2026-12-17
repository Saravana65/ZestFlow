import * as Location from 'expo-location';

import { CampusLocation, LocationPermissionStatus } from '@/models';

export interface CurrentLocationResult {
  status: LocationPermissionStatus;
  location?: CampusLocation;
  accuracyMeters?: number;
  errorMessage?: string;
}

/**
 * Requests foreground location permission ONLY when explicitly triggered by the user.
 * Never transmits coordinates externally and never calls external reverse-geocoding APIs.
 */
export async function fetchDeviceCurrentLocation(): Promise<CurrentLocationResult> {
  try {
    const servicesEnabled = await Location.hasServicesEnabledAsync();
    if (!servicesEnabled) {
      return {
        status: 'services_disabled',
        errorMessage:
          'Device location services are turned off. Enable GPS or pick a campus location manually.',
      };
    }

    const existing = await Location.getForegroundPermissionsAsync();
    let finalStatus = existing.status;
    let canAskAgain = existing.canAskAgain;

    if (finalStatus !== Location.PermissionStatus.GRANTED) {
      if (!canAskAgain && finalStatus === Location.PermissionStatus.DENIED) {
        return {
          status: 'permanently_denied',
          errorMessage:
            'Location permission was permanently denied. Open device settings to allow access, or select a campus drop point below.',
        };
      }

      const requested = await Location.requestForegroundPermissionsAsync();
      finalStatus = requested.status;
      canAskAgain = requested.canAskAgain;
    }

    if (finalStatus !== Location.PermissionStatus.GRANTED) {
      return {
        status: canAskAgain ? 'denied' : 'permanently_denied',
        errorMessage: canAskAgain
          ? 'Location permission is needed to detect your coordinates. You can still choose any campus or hostel gate manually.'
          : 'Location permission is permanently denied. Please enable it in Android Settings or select a campus location manually.',
      };
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });

    const lat = Number(position.coords.latitude.toFixed(6));
    const lng = Number(position.coords.longitude.toFixed(6));
    const accuracyMeters =
      typeof position.coords.accuracy === 'number' && Number.isFinite(position.coords.accuracy)
        ? Math.round(position.coords.accuracy)
        : undefined;

    const deviceLocation: CampusLocation = {
      id: `loc-device-${lat}-${lng}`,
      label: 'Current GPS Location',
      category: 'device_gps',
      categoryLabel: accuracyMeters
        ? `Device GPS (±${accuracyMeters} m)`
        : 'Device GPS',
      campusId: 'device-gps',
      campusName: 'On-Device GPS Reading',
      buildingOrGate: `Lat ${lat}, Lng ${lng}`,
      landmark: 'Pinpoint on map or enter flat/hostel details below',
      latitude: lat,
      longitude: lng,
      isDemoData: false,
    };

    return {
      status: 'granted',
      location: deviceLocation,
      accuracyMeters,
    };
  } catch {
    return {
      status: 'services_disabled',
      errorMessage:
        'Unable to read device location right now. Please select a campus or hostel drop point manually.',
    };
  }
}
