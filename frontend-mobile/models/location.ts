export type CampusLocationCategory =
  | 'college_campus'
  | 'boys_hostel'
  | 'girls_hostel'
  | 'main_gate'
  | 'hostel_gate'
  | 'academic_block'
  | 'library'
  | 'sports_complex'
  | 'device_gps';

export type LocationPermissionStatus =
  | 'undetermined'
  | 'granted'
  | 'denied'
  | 'permanently_denied'
  | 'services_disabled';

export interface CampusLocation {
  id: string;
  label: string;
  category: CampusLocationCategory;
  categoryLabel: string;
  campusId: string;
  campusName: string;
  buildingOrGate: string;
  landmark: string;
  latitude?: number;
  longitude?: number;
  isDefault?: boolean;
  isDemoData: boolean;
}

export interface DeliveryPreference {
  mode: 'standard' | 'campus_pool' | 'timely';
  leaveAtDoor: boolean;
  avoidCalling: boolean;
  deliveryInstructions?: string;
  campusLocationId?: string;
}

export interface ScheduledDelivery {
  id: string;
  scheduledForIso: string;
  windowLabel: string;
  isTimelyOrder: boolean;
}
