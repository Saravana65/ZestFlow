export const IST_OFFSET_MINUTES = 330; // Asia/Kolkata UTC+05:30
export const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;
export const MAX_SCHEDULING_HORIZON_DAYS = 7;

export interface SchedulingClock {
  readonly mode: 'system' | 'fixed' | 'simulated';
  nowMs: () => number;
  nowIso: () => string;
}

export const systemSchedulingClock: SchedulingClock = {
  mode: 'system',
  nowMs: () => Date.now(),
  nowIso: () => epochMsToISTIso(Date.now()),
};

export function createFixedClock(epochMsOrIso: number | string): SchedulingClock {
  const fixedMs =
    typeof epochMsOrIso === 'number' ? epochMsOrIso : Date.parse(epochMsOrIso);
  return {
    mode: 'fixed',
    nowMs: () => fixedMs,
    nowIso: () => epochMsToISTIso(fixedMs),
  };
}

export type SimulationSpeed = 1 | 5 | 10 | 30;

export interface AcceleratedSchedulingClock extends SchedulingClock {
  getSpeed: () => SimulationSpeed;
  setSpeed: (speed: SimulationSpeed) => void;
  isPaused: () => boolean;
  pause: () => void;
  resume: () => void;
  advanceByMs: (deltaMs: number) => void;
  resetTo: (epochMs: number) => void;
}

export function createAcceleratedClock(
  initialEpochMs: number = Date.now(),
  initialSpeed: SimulationSpeed = 1,
): AcceleratedSchedulingClock {
  let simBaseMs = initialEpochMs;
  let realAnchorMs = Date.now();
  let speed: SimulationSpeed = initialSpeed;
  let paused = false;

  const computeNowMs = (): number => {
    if (paused) return simBaseMs;
    const realElapsed = Math.max(0, Date.now() - realAnchorMs);
    return simBaseMs + realElapsed * speed;
  };

  return {
    mode: 'simulated',
    nowMs: computeNowMs,
    nowIso: () => epochMsToISTIso(computeNowMs()),
    getSpeed: () => speed,
    setSpeed: (nextSpeed) => {
      simBaseMs = computeNowMs();
      realAnchorMs = Date.now();
      speed = nextSpeed;
    },
    isPaused: () => paused,
    pause: () => {
      if (paused) return;
      simBaseMs = computeNowMs();
      paused = true;
    },
    resume: () => {
      if (!paused) return;
      realAnchorMs = Date.now();
      paused = false;
    },
    advanceByMs: (deltaMs) => {
      simBaseMs = computeNowMs() + deltaMs;
      realAnchorMs = Date.now();
    },
    resetTo: (epochMs) => {
      simBaseMs = epochMs;
      realAnchorMs = Date.now();
    },
  };
}

export interface ISTDateParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
  dateKey: string; // YYYY-MM-DD
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getISTDateParts(epochMs: number): ISTDateParts {
  const shifted = new Date(epochMs + IST_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = shifted.getUTCDate();
  const hour = shifted.getUTCHours();
  const minute = shifted.getUTCMinutes();
  const second = shifted.getUTCSeconds();
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dateKey: `${year}-${pad2(month)}-${pad2(day)}`,
  };
}

export function epochMsToISTIso(epochMs: number): string {
  const p = getISTDateParts(epochMs);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}+05:30`;
}

export function istDateTimeToEpochMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): number {
  const utcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  return utcMs - IST_OFFSET_MS;
}

export function parseDateKey(
  dateKey: string,
): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() + 1 !== month ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export interface SchedulingDateOption {
  dateKey: string;
  label: string;
  shortDateLabel: string;
  dayOffset: number;
  year: number;
  month: number;
  day: number;
}

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Calendar-aware date generator in Asia/Kolkata (+05:30).
 * Uses UTC calendar arithmetic on IST date components so midnight rollover and
 * month/year boundaries remain exact.
 */
export function getISTCalendarDates(
  nowMs: number,
  daysCount = MAX_SCHEDULING_HORIZON_DAYS,
): SchedulingDateOption[] {
  const today = getISTDateParts(nowMs);
  const clampedDays = Math.max(1, Math.min(MAX_SCHEDULING_HORIZON_DAYS, daysCount));
  const result: SchedulingDateOption[] = [];

  for (let offset = 0; offset < clampedDays; offset += 1) {
    const cal = new Date(Date.UTC(today.year, today.month - 1, today.day + offset));
    const year = cal.getUTCFullYear();
    const month = cal.getUTCMonth() + 1;
    const day = cal.getUTCDate();
    const weekday = WEEKDAY_NAMES[cal.getUTCDay()];
    const shortDateLabel = `${day} ${MONTH_NAMES[month - 1]}`;
    const label =
      offset === 0
        ? 'Today'
        : offset === 1
          ? 'Tomorrow'
          : `${weekday}, ${shortDateLabel}`;

    result.push({
      dateKey: `${year}-${pad2(month)}-${pad2(day)}`,
      label,
      shortDateLabel,
      dayOffset: offset,
      year,
      month,
      day,
    });
  }

  return result;
}

export function formatISTTimeLabel(epochMs: number): string {
  const { hour, minute } = getISTDateParts(epochMs);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${pad2(minute)} ${suffix}`;
}

export function formatISTDateLabel(dateKey: string, nowMs: number): string {
  const options = getISTCalendarDates(nowMs, MAX_SCHEDULING_HORIZON_DAYS);
  const match = options.find((opt) => opt.dateKey === dateKey);
  if (match) return match.label;
  const parsed = parseDateKey(dateKey);
  if (!parsed) return dateKey;
  return `${parsed.day} ${MONTH_NAMES[parsed.month - 1]}`;
}
