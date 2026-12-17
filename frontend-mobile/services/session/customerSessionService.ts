import AsyncStorage from '@react-native-async-storage/async-storage';

export const CUSTOMER_SESSION_HEADER = 'X-Customer-Session';
const CONNECTED_SESSION_STORAGE_KEY = 'zestflow.connected_customer_session_id';

let memoryConnectedSessionId: string | null = null;

function generateSessionId(): string {
  const gCrypto =
    typeof globalThis !== 'undefined'
      ? (globalThis as unknown as {
          crypto?: {
            randomUUID?: () => string;
            getRandomValues?: (arr: Uint8Array) => Uint8Array;
          };
        }).crypto
      : undefined;

  if (gCrypto?.randomUUID) {
    return `sess_${gCrypto.randomUUID()}`;
  }
  if (gCrypto?.getRandomValues) {
    const bytes = new Uint8Array(16);
    gCrypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `sess_${hex}`;
  }
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

export function isValidCustomerSessionId(id: string | null | undefined): boolean {
  if (!id) return false;
  const trimmed = id.trim();
  return trimmed.startsWith('sess_') && trimmed.length >= 12 && trimmed.length <= 128;
}

/**
 * Returns or creates the persisted Connected Mode customer session ID (`X-Customer-Session`).
 * Strictly isolated from local Demo Mode identity and never logged.
 */
export async function getConnectedCustomerSessionId(): Promise<string> {
  if (isValidCustomerSessionId(memoryConnectedSessionId)) {
    return memoryConnectedSessionId as string;
  }

  try {
    const stored = await AsyncStorage.getItem(CONNECTED_SESSION_STORAGE_KEY);
    if (isValidCustomerSessionId(stored)) {
      memoryConnectedSessionId = stored;
      return stored as string;
    }
    const created = generateSessionId();
    await AsyncStorage.setItem(CONNECTED_SESSION_STORAGE_KEY, created);
    memoryConnectedSessionId = created;
    return created;
  } catch {
    const created = generateSessionId();
    memoryConnectedSessionId = created;
    return created;
  }
}

export async function rotateConnectedCustomerSessionId(): Promise<string> {
  const created = generateSessionId();
  memoryConnectedSessionId = created;
  try {
    await AsyncStorage.setItem(CONNECTED_SESSION_STORAGE_KEY, created);
  } catch {
    // keep in-memory session when storage is unavailable
  }
  return created;
}

export function clearMemoryConnectedSessionForTests(): void {
  memoryConnectedSessionId = null;
}
