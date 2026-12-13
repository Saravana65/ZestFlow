const STORAGE_KEY = 'zestflow.customer_session_id';

export const CUSTOMER_SESSION_HEADER = 'X-Customer-Session';

let memorySessionId: string | null = null;

function generateSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `sess_${crypto.randomUUID()}`;
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `sess_${hex}`;
  }
  return `sess_${String(Date.now())}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getCustomerSessionId(): string {
  if (memorySessionId) {
    return memorySessionId;
  }
  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing && existing.trim().length > 0) {
      memorySessionId = existing;
      return existing;
    }
    const created = generateSessionId();
    window.localStorage.setItem(STORAGE_KEY, created);
    memorySessionId = created;
    return created;
  } catch {
    const created = generateSessionId();
    memorySessionId = created;
    return created;
  }
}

export function resetCustomerSessionForTests(): void {
  memorySessionId = null;
}
