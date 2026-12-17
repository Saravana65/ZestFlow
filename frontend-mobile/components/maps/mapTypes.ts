import { ViewStyle } from 'react-native';

import { GeoCoordinate } from '@/models';

export interface GoogleMapMarker {
  id: string;
  coordinate: GeoCoordinate;
  title?: string;
  description?: string;
  pinColor?: string;
  kind?: 'restaurant' | 'customer' | 'rider' | 'pooled_stop';
  headingDeg?: number;
}

export interface GoogleMapPolyline {
  id: string;
  coordinates: GeoCoordinate[];
  strokeColor: string;
  strokeWidth?: number;
}

export interface GoogleMapViewProps {
  center: GeoCoordinate;
  zoom?: number;
  markers?: GoogleMapMarker[];
  polylines?: GoogleMapPolyline[];
  fitCoordinates?: GeoCoordinate[];
  darkMode?: boolean;
  interactive?: boolean;
  onCenterChangeComplete?: (coordinate: GeoCoordinate) => void;
  onMapError?: (reason: string) => void;
  onRetry?: () => void;
  style?: ViewStyle;
  testID?: string;
}

/**
 * Google Maps JSON dark style aligned with ZestFlow dark-depth palette.
 */
export const DARK_GOOGLE_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#1b1d24' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#9ca3af' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#111318' }] },
  {
    featureType: 'administrative',
    elementType: 'geometry',
    stylers: [{ color: '#374151' }],
  },
  {
    featureType: 'poi',
    elementType: 'geometry',
    stylers: [{ color: '#222631' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#2b303c' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#3a4152' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#111827' }],
  },
];
