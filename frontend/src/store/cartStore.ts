import { create } from 'zustand';

export interface CartAddon {
  addon_id: string;
  name: string;
  price_paise: number;
}

export interface CartLineItem {
  lineKey: string;
  item_id: string;
  name: string;
  image_url: string;
  dietary_type: string;
  base_price_paise: number;
  variant_id?: string;
  variant_name?: string;
  variant_delta_paise: number;
  addons: CartAddon[];
  special_instructions: string;
  quantity: number;
}

export interface PendingCartConflict {
  existingRestaurantName: string;
  incomingRestaurantId: string;
  incomingRestaurantName: string;
  incomingItem: Omit<CartLineItem, 'lineKey'>;
}

interface CartState {
  restaurantId: string | null;
  restaurantName: string | null;
  items: CartLineItem[];
  deliveryMode: 'IMMEDIATE' | 'SCHEDULED' | 'POOLED';
  promoCode: string;
  pendingConflict: PendingCartConflict | null;
  addItem: (
    restaurantId: string,
    restaurantName: string,
    item: Omit<CartLineItem, 'lineKey'>,
  ) => boolean;
  confirmReplaceCart: () => void;
  cancelReplaceCart: () => void;
  updateQuantity: (lineKey: string, delta: number) => void;
  removeItem: (lineKey: string) => void;
  clearCart: () => void;
  setDeliveryMode: (mode: 'IMMEDIATE' | 'SCHEDULED' | 'POOLED') => void;
  setPromoCode: (code: string) => void;
}

const STORAGE_KEY = 'zestflow:cart:v1';

function buildLineKey(item: Omit<CartLineItem, 'lineKey'>): string {
  const addonPart = item.addons.map((a) => a.addon_id).sort().join(',');
  return `${item.item_id}::${item.variant_id || 'REG'}::${addonPart}::${item.special_instructions.trim()}`;
}

function loadPersisted(): Pick<CartState, 'restaurantId' | 'restaurantName' | 'items' | 'deliveryMode' | 'promoCode'> {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        restaurantId: parsed.restaurantId || null,
        restaurantName: parsed.restaurantName || null,
        items: Array.isArray(parsed.items) ? parsed.items : [],
        deliveryMode: parsed.deliveryMode || 'IMMEDIATE',
        promoCode: parsed.promoCode || '',
      };
    }
  } catch {
    // ignore storage errors
  }
  return { restaurantId: null, restaurantName: null, items: [], deliveryMode: 'IMMEDIATE', promoCode: '' };
}

function savePersisted(state: Pick<CartState, 'restaurantId' | 'restaurantName' | 'items' | 'deliveryMode' | 'promoCode'>) {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore storage errors
  }
}

const initial = loadPersisted();

export const useCartStore = create<CartState>((set, get) => ({
  restaurantId: initial.restaurantId,
  restaurantName: initial.restaurantName,
  items: initial.items,
  deliveryMode: initial.deliveryMode,
  promoCode: initial.promoCode,
  pendingConflict: null,

  addItem: (restaurantId, restaurantName, item) => {
    const st = get();
    if (st.restaurantId && st.restaurantId !== restaurantId && st.items.length > 0) {
      set({
        pendingConflict: {
          existingRestaurantName: st.restaurantName || st.restaurantId,
          incomingRestaurantId: restaurantId,
          incomingRestaurantName: restaurantName,
          incomingItem: item,
        },
      });
      return false;
    }
    const lineKey = buildLineKey(item);
    const existing = st.items.find((i) => i.lineKey === lineKey);
    const nextItems = existing
      ? st.items.map((i) =>
          i.lineKey === lineKey ? { ...i, quantity: Math.min(20, i.quantity + item.quantity) } : i,
        )
      : [...st.items, { ...item, lineKey }];
    const next = {
      restaurantId,
      restaurantName,
      items: nextItems,
      deliveryMode: st.deliveryMode,
      promoCode: st.promoCode,
    };
    savePersisted(next);
    set({ ...next, pendingConflict: null });
    return true;
  },

  confirmReplaceCart: () => {
    const c = get().pendingConflict;
    if (!c) return;
    const lineKey = buildLineKey(c.incomingItem);
    const next = {
      restaurantId: c.incomingRestaurantId,
      restaurantName: c.incomingRestaurantName,
      items: [{ ...c.incomingItem, lineKey }],
      deliveryMode: get().deliveryMode,
      promoCode: get().promoCode,
    };
    savePersisted(next);
    set({ ...next, pendingConflict: null });
  },

  cancelReplaceCart: () => set({ pendingConflict: null }),

  updateQuantity: (lineKey, delta) => {
    const st = get();
    const nextItems = st.items
      .map((i) => (i.lineKey === lineKey ? { ...i, quantity: i.quantity + delta } : i))
      .filter((i) => i.quantity > 0);
    const next = {
      restaurantId: nextItems.length > 0 ? st.restaurantId : null,
      restaurantName: nextItems.length > 0 ? st.restaurantName : null,
      items: nextItems,
      deliveryMode: st.deliveryMode,
      promoCode: st.promoCode,
    };
    savePersisted(next);
    set(next);
  },

  removeItem: (lineKey) => {
    const st = get();
    const nextItems = st.items.filter((i) => i.lineKey !== lineKey);
    const next = {
      restaurantId: nextItems.length > 0 ? st.restaurantId : null,
      restaurantName: nextItems.length > 0 ? st.restaurantName : null,
      items: nextItems,
      deliveryMode: st.deliveryMode,
      promoCode: st.promoCode,
    };
    savePersisted(next);
    set(next);
  },

  clearCart: () => {
    const next = {
      restaurantId: null,
      restaurantName: null,
      items: [],
      deliveryMode: 'IMMEDIATE' as const,
      promoCode: '',
    };
    savePersisted(next);
    set({ ...next, pendingConflict: null });
  },

  setDeliveryMode: (deliveryMode) => {
    const st = get();
    savePersisted({
      restaurantId: st.restaurantId,
      restaurantName: st.restaurantName,
      items: st.items,
      deliveryMode,
      promoCode: st.promoCode,
    });
    set({ deliveryMode });
  },

  setPromoCode: (promoCode) => {
    const st = get();
    savePersisted({
      restaurantId: st.restaurantId,
      restaurantName: st.restaurantName,
      items: st.items,
      deliveryMode: st.deliveryMode,
      promoCode,
    });
    set({ promoCode });
  },
}));
