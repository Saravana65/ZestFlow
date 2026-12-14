import type { OrderState } from '../types/simulation';
import { formatSimClock } from './formatters';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export function getAuthoritativeNowMs(simTimeIso: string | undefined): number {
  if (simTimeIso) {
    const parsed = Date.parse(simTimeIso);
    if (!Number.isNaN(parsed)) {
      return parsed;
    }
  }
  return Date.now();
}

export function formatKolkataIso(epochMs: number): string {
  const istDate = new Date(epochMs + IST_OFFSET_MS);
  return `${istDate.toISOString().slice(0, 19)}+05:30`;
}

export function getKolkataDateStr(epochMs: number): string {
  const istDate = new Date(epochMs + IST_OFFSET_MS);
  return istDate.toISOString().slice(0, 10);
}

export function getKolkataTimeStr(epochMs: number): string {
  const istDate = new Date(epochMs + IST_OFFSET_MS);
  return istDate.toISOString().slice(11, 16);
}

export type ScheduleDayMode = 'today' | 'tomorrow' | 'custom';

export function defaultScheduleSelection(
  simTimeIso: string | undefined,
  leadMinutes = 45,
): { dayMode: ScheduleDayMode; customDate: string; timeHHmm: string } {
  const baseMs = getAuthoritativeNowMs(simTimeIso);
  const targetMs = baseMs + leadMinutes * 60 * 1000;
  const baseDate = getKolkataDateStr(baseMs);
  const targetDate = getKolkataDateStr(targetMs);
  return {
    dayMode: targetDate !== baseDate ? 'tomorrow' : 'today',
    customDate: targetDate,
    timeHHmm: getKolkataTimeStr(targetMs),
  };
}

export function buildScheduledTargetIso(
  dayMode: ScheduleDayMode,
  customDate: string,
  timeHHmm: string,
  simTimeIso: string | undefined,
): { iso: string; error: string | null } {
  const nowMs = getAuthoritativeNowMs(simTimeIso);

  if (!/^\d{2}:\d{2}$/.test(timeHHmm)) {
    return { iso: '', error: 'Select a valid delivery time (HH:MM).' };
  }

  let dateStr: string;
  if (dayMode === 'today') {
    dateStr = getKolkataDateStr(nowMs);
  } else if (dayMode === 'tomorrow') {
    dateStr = getKolkataDateStr(nowMs + 24 * 60 * 60 * 1000);
  } else {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(customDate)) {
      return { iso: '', error: 'Select a valid custom delivery date.' };
    }
    dateStr = customDate;
  }

  const targetIso = `${dateStr}T${timeHHmm}:00+05:30`;
  const targetMs = Date.parse(targetIso);
  if (Number.isNaN(targetMs)) {
    return { iso: '', error: 'Invalid date or time.' };
  }

  if (targetMs <= nowMs) {
    return { iso: '', error: 'Requested delivery time must be in the future.' };
  }

  return { iso: targetIso, error: null };
}

export function formatKotCountdown(
  kotTriggerIso: string | undefined,
  simTimeIso: string | undefined,
  kotFired: boolean,
): string {
  if (kotFired) {
    return 'Triggered';
  }
  if (!kotTriggerIso) {
    return 'Unavailable';
  }
  const triggerMs = Date.parse(kotTriggerIso);
  const nowMs = getAuthoritativeNowMs(simTimeIso);
  if (Number.isNaN(triggerMs)) {
    return 'Unavailable';
  }
  const diffSec = Math.max(0, Math.floor((triggerMs - nowMs) / 1000));
  if (diffSec === 0) {
    return 'Triggered';
  }
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  if (hrs > 0) {
    return `${String(hrs)}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${String(mins)}m ${String(secs).padStart(2, '0')}s`;
}

export type PunctualityStatus =
  'pending' | 'on_time' | 'early' | 'late' | 'delivered' | 'unavailable';

export interface PunctualityResult {
  status: PunctualityStatus;
  label: string;
  diffMins: number | null;
}

/**
 * Frontend presentation thresholds comparing predicted arrival (sim_time + live_eta_mins)
 * against requested target_time: within +-2 mins is "Expected on time".
 * During SCHEDULED_HOLD, live_eta_mins excludes the hold duration, so we show a pending label.
 */
export function evaluatePunctuality(
  order: {
    state: OrderState;
    target_time: string | null;
    live_eta_mins: number;
  },
  simTimeIso: string | undefined,
): PunctualityResult {
  if (order.state === 'SCHEDULED_HOLD') {
    return {
      status: 'pending',
      label: order.target_time
        ? `Scheduled for ${formatSimClock(order.target_time)}`
        : 'Arrival estimate pending',
      diffMins: null,
    };
  }
  if (!order.target_time) {
    return { status: 'unavailable', label: 'Arrival estimate unavailable', diffMins: null };
  }
  if (order.state === 'DELIVERED') {
    return { status: 'delivered', label: 'Delivered', diffMins: null };
  }
  if (order.state === 'CANCELLED') {
    return { status: 'unavailable', label: 'Cancelled', diffMins: null };
  }
  const targetMs = Date.parse(order.target_time);
  const nowMs = getAuthoritativeNowMs(simTimeIso);
  if (Number.isNaN(targetMs) || !Number.isFinite(order.live_eta_mins)) {
    return { status: 'unavailable', label: 'Arrival estimate unavailable', diffMins: null };
  }

  const predictedArrivalMs = nowMs + order.live_eta_mins * 60 * 1000;
  const diffMins = Math.round((predictedArrivalMs - targetMs) / 60_000);

  if (diffMins <= -3) {
    return {
      status: 'early',
      label: `Expected early (~${String(Math.abs(diffMins))} min)`,
      diffMins,
    };
  }
  if (diffMins >= 3) {
    return {
      status: 'late',
      label: `Expected late (~${String(diffMins)} min)`,
      diffMins,
    };
  }
  return { status: 'on_time', label: 'Expected on time', diffMins };
}
