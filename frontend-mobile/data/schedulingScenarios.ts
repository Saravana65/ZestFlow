import {
  LunchBreakPreset,
  SchedulingEligibility,
  SchedulingScenarioId,
} from '@/models';

export interface SchedulingScenarioDefinition {
  id: SchedulingScenarioId;
  label: string;
  eligibility: SchedulingEligibility;
  title: string;
  message: string;
  schedulingFeePaise: number;
  extraPrepDelayMinutes: number;
  slotCapacityRemaining: number;
  maxCapacity: number;
  isDemoData: true;
}

export const DEFAULT_LUNCH_BREAK_PRESETS: LunchBreakPreset[] = [
  {
    id: 'morning_break',
    label: 'Morning Break',
    subtitle: '10:45 AM',
    hour: 10,
    minute: 45,
  },
  {
    id: 'lunch_break',
    label: 'Lunch Break',
    subtitle: '1:00 PM',
    hour: 13,
    minute: 0,
  },
  {
    id: 'afternoon_break',
    label: 'Afternoon Break',
    subtitle: '3:30 PM',
    hour: 15,
    minute: 30,
  },
  {
    id: 'after_classes',
    label: 'After Classes',
    subtitle: '5:15 PM',
    hour: 17,
    minute: 15,
  },
  {
    id: 'evening_hostel',
    label: 'Evening Hostel',
    subtitle: '8:00 PM',
    hour: 20,
    minute: 0,
  },
];

export const SCHEDULING_SCENARIOS: Record<
  SchedulingScenarioId,
  SchedulingScenarioDefinition
> = {
  standard_scheduled_success: {
    id: 'standard_scheduled_success',
    label: 'Scenario 1: Standard Scheduled Delivery',
    eligibility: 'ELIGIBLE',
    title: 'Scheduled delivery is available.',
    message:
      'Your order will be queued locally and timed for your requested arrival window (Simulated).',
    schedulingFeePaise: 0,
    extraPrepDelayMinutes: 0,
    slotCapacityRemaining: 4,
    maxCapacity: 6,
    isDemoData: true,
  },
  lunch_break_success: {
    id: 'lunch_break_success',
    label: 'Scenario 2: Lunch Break Delivery',
    eligibility: 'ELIGIBLE',
    title: 'Lunch break delivery window available.',
    message:
      'Timed for your campus lunch break with no extra scheduling fee (Simulated).',
    schedulingFeePaise: 0,
    extraPrepDelayMinutes: 0,
    slotCapacityRemaining: 3,
    maxCapacity: 6,
    isDemoData: true,
  },
  scheduled_pool_success: {
    id: 'scheduled_pool_success',
    label: 'Scenario 3: Scheduled Campus Pool',
    eligibility: 'ELIGIBLE',
    title: 'Scheduled Campus Pool is available.',
    message:
      'Compatible scheduled campus orders are available in this window for shared delivery savings (Simulated).',
    schedulingFeePaise: 0,
    extraPrepDelayMinutes: 0,
    slotCapacityRemaining: 2,
    maxCapacity: 3,
    isDemoData: true,
  },
  time_in_past: {
    id: 'time_in_past',
    label: 'Scenario 4: Requested Time in Past',
    eligibility: 'TIME_IN_PAST',
    title: 'Selected delivery time has already passed.',
    message: 'Please choose an upcoming delivery time slot.',
    schedulingFeePaise: 0,
    extraPrepDelayMinutes: 0,
    slotCapacityRemaining: 0,
    maxCapacity: 6,
    isDemoData: true,
  },
  insufficient_lead_time: {
    id: 'insufficient_lead_time',
    label: 'Scenario 5: Insufficient Lead Time',
    eligibility: 'INSUFFICIENT_LEAD_TIME',
    title: 'Selected time is too soon for preparation and delivery.',
    message:
      'Choose a later delivery slot that allows enough time for cooking and campus transit.',
    schedulingFeePaise: 0,
    extraPrepDelayMinutes: 0,
    slotCapacityRemaining: 0,
    maxCapacity: 6,
    isDemoData: true,
  },
  restaurant_closed: {
    id: 'restaurant_closed',
    label: 'Scenario 6: Restaurant Closed During Prep',
    eligibility: 'RESTAURANT_CLOSED',
    title: 'Restaurant is closed during the required preparation time.',
    message:
      'Select a delivery time within the restaurant’s demonstration operating hours.',
    schedulingFeePaise: 0,
    extraPrepDelayMinutes: 0,
    slotCapacityRemaining: 0,
    maxCapacity: 6,
    isDemoData: true,
  },
  slot_capacity_reached: {
    id: 'slot_capacity_reached',
    label: 'Scenario 7: Fully Booked Kitchen Slot',
    eligibility: 'CAPACITY_REACHED',
    title: 'This demonstration kitchen slot is full.',
    message:
      'High demand in this 15-minute window. Please select another nearby slot.',
    schedulingFeePaise: 0,
    extraPrepDelayMinutes: 0,
    slotCapacityRemaining: 0,
    maxCapacity: 6,
    isDemoData: true,
  },
  unsupported_location: {
    id: 'unsupported_location',
    label: 'Scenario 8: Unsupported Location',
    eligibility: 'LOCATION_NOT_SUPPORTED',
    title: 'Scheduled campus delivery is not supported at this location.',
    message:
      'Select a supported campus gate, hostel, or academic block to schedule delivery.',
    schedulingFeePaise: 0,
    extraPrepDelayMinutes: 0,
    slotCapacityRemaining: 0,
    maxCapacity: 6,
    isDemoData: true,
  },
  freshness_constraint: {
    id: 'freshness_constraint',
    label: 'Scenario 9: Post-Preparation Freshness Constraint',
    eligibility: 'FRESHNESS_CONSTRAINT',
    title: 'This food needs direct delivery after preparation.',
    message:
      'Post-preparation transit and stop time would exceed the item’s optimal freshness window.',
    schedulingFeePaise: 0,
    extraPrepDelayMinutes: 0,
    slotCapacityRemaining: 2,
    maxCapacity: 6,
    isDemoData: true,
  },
  scheduled_pool_incompatible: {
    id: 'scheduled_pool_incompatible',
    label: 'Scenario 10: Scheduled Pooling Incompatible',
    eligibility: 'POOLING_NOT_COMPATIBLE',
    title: 'Campus Pool is not available for this scheduled window.',
    message:
      'You can switch to Standard Scheduled delivery, pick another slot, or deliver now.',
    schedulingFeePaise: 0,
    extraPrepDelayMinutes: 0,
    slotCapacityRemaining: 2,
    maxCapacity: 6,
    isDemoData: true,
  },
  quote_expired: {
    id: 'quote_expired',
    label: 'Scenario 11: Expired Scheduling Quote',
    eligibility: 'QUOTE_EXPIRED',
    title: 'Your scheduled delivery estimate expired.',
    message:
      'Please review the refreshed delivery window before placing your simulated order.',
    schedulingFeePaise: 0,
    extraPrepDelayMinutes: 0,
    slotCapacityRemaining: 3,
    maxCapacity: 6,
    isDemoData: true,
  },
  next_day_midnight_rollover: {
    id: 'next_day_midnight_rollover',
    label: 'Scenario 12: Next-Day Midnight Rollover',
    eligibility: 'ELIGIBLE',
    title: 'Scheduled for tomorrow’s operating window.',
    message:
      'Your order is scheduled across midnight for tomorrow’s selected campus slot.',
    schedulingFeePaise: 0,
    extraPrepDelayMinutes: 0,
    slotCapacityRemaining: 5,
    maxCapacity: 6,
    isDemoData: true,
  },
  simulated_prep_delay: {
    id: 'simulated_prep_delay',
    label: 'Scenario 13: Simulated Preparation Delay',
    eligibility: 'INSUFFICIENT_LEAD_TIME',
    title: 'Preparation delay shifts arrival past your selected window.',
    message:
      'A simulated kitchen delay means this slot can no longer be met; please pick a later slot.',
    schedulingFeePaise: 0,
    extraPrepDelayMinutes: 20,
    slotCapacityRemaining: 2,
    maxCapacity: 6,
    isDemoData: true,
  },
};

export const SCHEDULING_SCENARIO_LIST = Object.values(SCHEDULING_SCENARIOS);
