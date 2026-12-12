import type { OrderState } from '../types/simulation';

const IST_OFFSET_MINUTES = 330; // +05:30 Asia/Kolkata
const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;

export type PredictedAccuracyStatus = 'early' | 'on_time' | 'late' | 'unavailable';

export interface PredictedAccuracyResult {
  status: PredictedAccuracyStatus;
  label: string;
  deltaMinutes: number | null;
}

export interface ScheduledCountdowns {
  deliveryRemainingSeconds: number | null;
  kotRemainingSeconds: number | null;
}

export function getAuthoritativeNowMs(simTime?: string): number {
  if (simTime) {
    const parsed = Date.parse(simTime);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return Date.now();
}

export function toIstDateTimeInputs(epochMs: number): { date: string; time: string } {
  const ist = new Date(epochMs + IST_OFFSET_MS);
  const iso = ist.toISOString();
  return {
    date: iso.slice(0, 10),
    time: iso.slice(11, 16),
  };
}

export function parseIstDateTimeToIso(dateStr: string, timeStr: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !/^\d{2}:\d{2}$/.test(timeStr)) {
    return null;
  }
  const iso = `${dateStr}T${timeStr}:00+05:30`;
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) {
    return null;
  }
  return iso;
}

export function validateScheduledTarget(
  dateStr: string,
  timeStr: string,
  simTime?: string,
): { valid: true; iso: string } | { valid: false; error: string } {
  if (!dateStr || !timeStr) {
    return { valid: false, error: 'Select both a delivery date and time.' };
  }
  const iso = parseIstDateTimeToIso(dateStr, timeStr);
  if (!iso) {
    return { valid: false, error: 'Invalid delivery date or time.' };
  }
  const targetMs = Date.parse(iso);
  const refMs = getAuthoritativeNowMs(simTime);
  if (targetMs <= refMs) {
    return {
      valid: false,
      error: 'Requested delivery time must be in the future relative to the simulation clock.',
    };
  }
  return { valid: true, iso };
}

export function formatIstDateTime(isoTimestamp: string | null | undefined): string {
  if (!isoTimestamp) {
    return 'Unavailable';
  }
  const parsed = Date.parse(isoTimestamp);
  if (Number.isNaN(parsed)) {
    return 'Unavailable';
  }
  const ist = new Date(parsed + IST_OFFSET_MS);
  const iso = ist.toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 19)} IST`;
}

export function formatCountdownSeconds(totalSeconds: number | null): string {
  if (totalSeconds === null || !Number.isFinite(totalSeconds)) {
    return 'Unavailable';
  }
  if (totalSeconds <= 0) {
    return 'Due now';
  }
  const rounded = Math.floor(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;
  if (hours > 0) {
    return `${String(hours)}h ${String(minutes).padStart(2, '0')}m`;
  }
  if (minutes > 0) {
    return `${String(minutes)}m ${String(seconds).padStart(2, '0')}s`;
  }
  return `${String(seconds)}s`;
}

export function computeScheduledCountdowns(
  targetTime: string | null | undefined,
  kotTriggerTime: string | null | undefined,
  simTime: string | undefined,
): ScheduledCountdowns {
  if (!simTime) {
    return { deliveryRemainingSeconds: null, kotRemainingSeconds: null };
  }
  const simMs = Date.parse(simTime);
  if (Number.isNaN(simMs)) {
    return { deliveryRemainingSeconds: null, kotRemainingSeconds: null };
  }

  let deliveryRemainingSeconds: number | null = null;
  if (targetTime) {
    const targetMs = Date.parse(targetTime);
    if (!Number.isNaN(targetMs)) {
      deliveryRemainingSeconds = Math.max(0, Math.floor((targetMs - simMs) / 1000));
    }
  }

  let kotRemainingSeconds: number | null = null;
  if (kotTriggerTime) {
    const kotMs = Date.parse(kotTriggerTime);
    if (!Number.isNaN(kotMs)) {
      kotRemainingSeconds = Math.max(0, Math.floor((kotMs - simMs) / 1000));
    }
  }

  return { deliveryRemainingSeconds, kotRemainingSeconds };
}

export function evaluatePredictedAccuracy(params: {
  state: OrderState;
  targetTime: string | null | undefined;
  liveEtaMins: number | null | undefined;
  simTime: string | undefined;
}): PredictedAccuracyResult {
  const { state, targetTime, liveEtaMins, simTime } = params;
  if (!targetTime || !simTime || state === 'DELIVERED') {
    return {
      status: 'unavailable',
      label:
        state === 'DELIVERED'
          ? 'Actual delivery timestamp unavailable'
          : 'Delivery estimate unavailable',
      deltaMinutes: null,
    };
  }
  if (liveEtaMins === null || liveEtaMins === undefined || !Number.isFinite(liveEtaMins)) {
    return {
      status: 'unavailable',
      label: 'Delivery estimate unavailable',
      deltaMinutes: null,
    };
  }

  const simMs = Date.parse(simTime);
  const targetMs = Date.parse(targetTime);
  if (Number.isNaN(simMs) || Number.isNaN(targetMs)) {
    return {
      status: 'unavailable',
      label: 'Delivery estimate unavailable',
      deltaMinutes: null,
    };
  }

  const predictedArrivalMs = simMs + liveEtaMins * 60 * 1000;
  const deltaMinutes = Number(((predictedArrivalMs - targetMs) / 60000).toFixed(1));

  if (deltaMinutes < -3.0) {
    return {
      status: 'early',
      label: 'Expected to arrive early',
      deltaMinutes,
    };
  }
  if (deltaMinutes <= 2.0) {
    return {
      status: 'on_time',
      label: 'Expected to arrive on time',
      deltaMinutes,
    };
  }
  return {
    status: 'late',
    label: 'Expected to arrive late',
    deltaMinutes,
  };
}

export function getFreshnessStatus(
  remainingMins: number,
  limitMins: number,
): { label: string; toneClass: string } {
  if (remainingMins <= 0) {
    return { label: 'At risk', toneClass: 'bg-red-50 text-red-700 border-red-200' };
  }
  const ratio = limitMins > 0 ? remainingMins / limitMins : 0;
  if (ratio <= 0.3) {
    return { label: 'Monitor closely', toneClass: 'bg-amber-50 text-amber-800 border-amber-200' };
  }
  return {
    label: 'Fresh headroom',
    toneClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  };
}

export function formatCustomerLifecycleLabel(state: OrderState): string {
  switch (state) {
    case 'SCHEDULED_HOLD':
      return 'Scheduled';
    case 'KOT_FIRED_PREPARING':
      return 'Preparing your food';
    case 'RIDER_WAITING_AT_RESTAURANT':
      return 'Rider waiting for pickup';
    case 'OUT_FOR_DELIVERY':
      return 'On the way';
    case 'DELIVERED':
      return 'Delivered';
    case 'CANCELLED':
      return 'Cancelled';
  }
}
