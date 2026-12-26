import { create } from 'zustand';

interface CustomerAuthState {
  token: string | null;
  customerId: string | null;
  email: string | null;
  fullName: string | null;
  setSession: (session: { token: string; customerId: string; email: string; fullName?: string }) => void;
  clearSession: () => void;
}

const KEY = 'zestflow:cust_auth:v1';

function loadAuth() {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(KEY) : null;
    if (raw) {
      const p = JSON.parse(raw);
      return {
        token: p.token || null,
        customerId: p.customerId || null,
        email: p.email || null,
        fullName: p.fullName || null,
      };
    }
  } catch {
    // ignore
  }
  return { token: null, customerId: null, email: null, fullName: null };
}

const init = loadAuth();

export const useCustomerAuthStore = create<CustomerAuthState>((set) => ({
  token: init.token,
  customerId: init.customerId,
  email: init.email,
  fullName: init.fullName,

  setSession: ({ token, customerId, email, fullName }) => {
    const next = { token, customerId, email, fullName: fullName || 'ZestFlow Customer' };
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    set(next);
  },

  clearSession: () => {
    try {
      window.localStorage.removeItem(KEY);
    } catch {
      // ignore
    }
    set({ token: null, customerId: null, email: null, fullName: null });
  },
}));
