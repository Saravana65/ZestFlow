import {
  KitchenDelayLevel,
  TrackingScenarioId,
  TrafficLevel,
} from '@/models';

export interface TrackingScenarioDefinition {
  id: TrackingScenarioId;
  label: string;
  trafficLevel: TrafficLevel;
  trafficMultiplier: number;
  kitchenDelayLevel: KitchenDelayLevel;
  kitchenDelayMinutes: number;
  isDemoData: true;
}

export const TRACKING_SCENARIOS: Record<
  TrackingScenarioId,
  TrackingScenarioDefinition
> = {
  normal_immediate: {
    id: 'normal_immediate',
    label: '1. Normal Immediate Delivery',
    trafficLevel: 'normal',
    trafficMultiplier: 1.0,
    kitchenDelayLevel: 'none',
    kitchenDelayMinutes: 0,
    isDemoData: true,
  },
  standard_scheduled: {
    id: 'standard_scheduled',
    label: '2. Standard Scheduled Delivery',
    trafficLevel: 'normal',
    trafficMultiplier: 1.0,
    kitchenDelayLevel: 'none',
    kitchenDelayMinutes: 0,
    isDemoData: true,
  },
  immediate_campus_pool: {
    id: 'immediate_campus_pool',
    label: '3. Immediate Campus Pool Delivery',
    trafficLevel: 'normal',
    trafficMultiplier: 1.0,
    kitchenDelayLevel: 'none',
    kitchenDelayMinutes: 0,
    isDemoData: true,
  },
  scheduled_campus_pool: {
    id: 'scheduled_campus_pool',
    label: '4. Scheduled Campus Pool Delivery',
    trafficLevel: 'normal',
    trafficMultiplier: 1.0,
    kitchenDelayLevel: 'none',
    kitchenDelayMinutes: 0,
    isDemoData: true,
  },
  moderate_traffic: {
    id: 'moderate_traffic',
    label: '5. Moderate Traffic Delay',
    trafficLevel: 'moderate',
    trafficMultiplier: 1.4,
    kitchenDelayLevel: 'none',
    kitchenDelayMinutes: 0,
    isDemoData: true,
  },
  heavy_traffic: {
    id: 'heavy_traffic',
    label: '6. Heavy Traffic Delay',
    trafficLevel: 'heavy',
    trafficMultiplier: 1.85,
    kitchenDelayLevel: 'none',
    kitchenDelayMinutes: 0,
    isDemoData: true,
  },
  kitchen_delay: {
    id: 'kitchen_delay',
    label: '7. Kitchen Preparation Delay (+10m)',
    trafficLevel: 'normal',
    trafficMultiplier: 1.0,
    kitchenDelayLevel: 'delay_10',
    kitchenDelayMinutes: 10,
    isDemoData: true,
  },
  rider_waiting_pickup: {
    id: 'rider_waiting_pickup',
    label: '8. Rider Waiting at Pickup',
    trafficLevel: 'normal',
    trafficMultiplier: 1.0,
    kitchenDelayLevel: 'delay_5',
    kitchenDelayMinutes: 5,
    isDemoData: true,
  },
  scheduled_within_window: {
    id: 'scheduled_within_window',
    label: '9. Scheduled Arriving Within Window',
    trafficLevel: 'normal',
    trafficMultiplier: 1.0,
    kitchenDelayLevel: 'none',
    kitchenDelayMinutes: 0,
    isDemoData: true,
  },
  scheduled_exceeding_window: {
    id: 'scheduled_exceeding_window',
    label: '10. Scheduled Exceeding Window',
    trafficLevel: 'heavy',
    trafficMultiplier: 1.85,
    kitchenDelayLevel: 'delay_10',
    kitchenDelayMinutes: 10,
    isDemoData: true,
  },
  freshness_risk: {
    id: 'freshness_risk',
    label: '11. Food Freshness Risk',
    trafficLevel: 'heavy',
    trafficMultiplier: 1.9,
    kitchenDelayLevel: 'none',
    kitchenDelayMinutes: 0,
    isDemoData: true,
  },
  background_resume: {
    id: 'background_resume',
    label: '12. Background & Resume Recovery',
    trafficLevel: 'normal',
    trafficMultiplier: 1.0,
    kitchenDelayLevel: 'none',
    kitchenDelayMinutes: 0,
    isDemoData: true,
  },
  multiple_active_orders: {
    id: 'multiple_active_orders',
    label: '13. Multiple Active Orders',
    trafficLevel: 'normal',
    trafficMultiplier: 1.0,
    kitchenDelayLevel: 'none',
    kitchenDelayMinutes: 0,
    isDemoData: true,
  },
  delivery_completed: {
    id: 'delivery_completed',
    label: '14. Successful Delivery Completion',
    trafficLevel: 'recovered',
    trafficMultiplier: 1.0,
    kitchenDelayLevel: 'recovered',
    kitchenDelayMinutes: 0,
    isDemoData: true,
  },
};

export const TRACKING_SCENARIO_LIST = Object.values(TRACKING_SCENARIOS);
