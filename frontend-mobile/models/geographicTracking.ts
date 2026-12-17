import { OrderStatus } from './order';
import { PoolingOrderStatus } from './pooling';
import { ScheduledDeliveryRisk } from './tracking';

export interface GeoCoordinate {
  latitude: number;
  longitude: number;
}

export type MapServiceMode =
  | 'openfreemap_live'
  | 'google_maps_live'
  | 'offline_schematic_demo'
  | 'unavailable_fallback';

export interface GoogleMapsConfigStatus {
  mapsApiKeyConfigured: boolean;
  androidConfigured: boolean;
  webConfigured: boolean;
  activeMode: MapServiceMode;
  statusMessage: string;
}

export type GeographicStopKind =
  | 'restaurant_pickup'
  | 'pooled_drop'
  | 'customer_destination';

export interface GeographicRouteStop {
  id: string;
  kind: GeographicStopKind;
  coordinate: GeoCoordinate;
  label: string;
  sequenceOrder: number;
  isCompleted: boolean;
  /** True when unrelated customer identity/address is anonymized */
  isAnonymized?: boolean;
}

export interface GeographicRouteGeometry {
  routeId: string;
  provider: 'osrm_public' | 'backend_routing_service' | 'unavailable';
  activeCoordinates: GeoCoordinate[];
  completedCoordinates: GeoCoordinate[];
  stops: GeographicRouteStop[];
  totalDistanceMeters: number;
  remainingDistanceMeters: number;
  isSimulatedOnRoads: boolean;
}

export type TrackingSheetSnapState = 'collapsed' | 'half' | 'expanded';

export type TrackingConnectionState =
  | 'disconnected_demo'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'unavailable';

export type TrackingWebSocketEvent =
  | { type: 'rider_position'; coordinate: GeoCoordinate; headingDeg: number; timestampIso: string }
  | { type: 'route_updated'; route: GeographicRouteGeometry }
  | { type: 'eta_updated'; etaMinutes: number; arrivalWindowLabel: string }
  | { type: 'pickup_confirmed'; pickedUpAtIso: string }
  | { type: 'delivery_completed'; deliveredAtIso: string }
  | { type: 'traffic_updated'; bannerMessage: string }
  | { type: 'pooling_adjusted'; poolingStatus: PoolingOrderStatus; stops: GeographicRouteStop[] }
  | { type: 'kitchen_delay'; delayMinutes: number; message: string }
  | { type: 'connection_state'; state: TrackingConnectionState; message?: string };

export interface GeographicTrackingViewModel {
  orderId: string;
  status: OrderStatus;
  poolingStatus?: PoolingOrderStatus;
  mapConfig: GoogleMapsConfigStatus;
  geoRoute: GeographicRouteGeometry | null;
  riderCoordinate: GeoCoordinate | null;
  riderHeadingDeg: number;
  shouldShowRiderMovement: boolean;
  isScheduledPrePrep: boolean;
  scheduledRisk?: ScheduledDeliveryRisk;
  remainingDistanceMeters: number;
  etaMinutes: number;
  arrivalWindowLabel: string;
  connectionState: TrackingConnectionState;
}
