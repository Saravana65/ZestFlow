import { env } from './env';

const API_BASE = env.VITE_API_BASE_URL.replace(/\/+$/, '');

export interface CommerceRestaurant {
  restaurant_id: string;
  name: string;
  cuisine_categories: string[];
  image_url: string;
  coords: [number, number];
  campus_zone_id: string;
  address: string;
  estimated_kpt_mins: number;
  estimated_delivery_mins: number;
  delivery_distance_km: number;
  delivery_fee_paise?: number;
  delivery_fee_inr?: number;
  serviceable?: boolean;
  serviceability_reason?: string | null;
  operating_hours: string;
  price_for_two_paise: number;
  price_for_two_inr: number;
  rating_demo: number;
  promo_badge: string;
  is_veg_only: boolean;
  available: boolean;
  is_demo_catalogue: boolean;
  menu_count?: number;
}

export interface CommerceVariant {
  variant_id: string;
  name: string;
  price_delta_paise: number;
  price_delta_inr: number;
}

export interface CommerceAddon {
  addon_id: string;
  name: string;
  price_paise: number;
  price_inr: number;
  dietary_type: string;
}

export interface CommerceMenuItem {
  item_id: string;
  restaurant_id: string;
  name: string;
  description: string;
  category: string;
  price_paise: number;
  price_inr: number;
  image_url: string;
  estimated_kpt_mins: number;
  freshness_limit_mins: number;
  freshness_profile: string;
  dietary_type: 'VEG' | 'NON_VEG' | 'VEGAN';
  available: boolean;
  variants: CommerceVariant[];
  addons: CommerceAddon[];
  rating_demo: number;
  is_demo_estimate: boolean;
}

export interface CartQuotePricing {
  subtotal_paise: number;
  subtotal_inr: number;
  discount_paise: number;
  discount_inr: number;
  delivery_fee_paise: number;
  delivery_fee_inr: number;
  platform_fee_paise: number;
  platform_fee_inr: number;
  tax_paise: number;
  tax_inr: number;
  total_paise: number;
  total_inr: number;
  is_demo_pricing: boolean;
}

export interface UnifiedOrderDoc {
  order_id: string;
  customer_id: string;
  restaurant_id: string;
  restaurant_name: string;
  status: string;
  delivery_mode: string;
  payment: {
    payment_id: string;
    method: string;
    amount_paise: number;
    status: string;
    simulated_ref: string;
  };
  items: Array<{
    line_id: string;
    item_id: string;
    item_name: string;
    quantity: number;
    unit_price_paise: number;
    line_total_paise: number;
    line_total_inr: number;
    variant_name: string;
    addons: Array<{ addon_id: string; name: string; price_paise: number }>;
    special_instructions: string;
  }>;
  pricing: CartQuotePricing;
  destination: { label: string; lat: number; lon: number };
  logistics: {
    assigned_rider_id: string | null;
    batch_id: string | null;
    strategy_selected: string;
    predicted_prep_mins: number;
    predicted_eta_mins: number;
    freshness_score: number;
    route_distance_km: number;
    pooling_eligible: boolean;
    scheduled_target_iso: string | null;
    kitchen_release_iso: string | null;
    simulated: boolean;
  };
  timeline: Array<{ status: string; timestamp: number; note: string }>;
  created_at_epoch: number;
}

export class CommerceApiError extends Error {
  status: number;
  isNetworkError: boolean;

  constructor(message: string, status = 0, isNetworkError = false) {
    super(message);
    this.name = 'CommerceApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
  }
}

async function reqJson<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    });
  } catch (err) {
    throw new CommerceApiError(
      err instanceof Error ? err.message : 'Backend server is unreachable',
      0,
      true,
    );
  }
  const text = await res.text();
  let data: unknown = null;
  try {
    data = JSON.parse(text);
  } catch {
    if (!res.ok) {
      throw new CommerceApiError(`HTTP ${res.status} from ${path}`, res.status, false);
    }
    throw new CommerceApiError(`Invalid response from ${path}`, res.status, false);
  }
  if (!res.ok) {
    const detail = (data as { detail?: string })?.detail || `HTTP ${res.status}`;
    throw new CommerceApiError(detail, res.status, false);
  }
  return data as T;
}

export async function fetchCommerceRestaurants(params?: {
  search?: string;
  cuisine?: string;
  dietary?: string;
  veg_only?: boolean;
  lat?: number;
  lon?: number;
}): Promise<{ restaurants: CommerceRestaurant[]; total: number }> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set('search', params.search);
  if (params?.cuisine) qs.set('cuisine', params.cuisine);
  if (params?.dietary && params.dietary !== 'ALL') qs.set('dietary', params.dietary);
  if (params?.veg_only) qs.set('veg_only', 'true');
  if (typeof params?.lat === 'number') qs.set('lat', String(params.lat));
  if (typeof params?.lon === 'number') qs.set('lon', String(params.lon));
  const q = qs.toString();
  return reqJson(`/commerce/restaurants${q ? `?${q}` : ''}`);
}

export async function fetchCommerceRestaurantDetail(
  restaurantId: string,
  coords?: { lat: number; lon: number },
): Promise<{
  restaurant: CommerceRestaurant;
  menu: CommerceMenuItem[];
  categories: string[];
  total_items: number;
}> {
  const qs = new URLSearchParams();
  if (coords) {
    qs.set('lat', String(coords.lat));
    qs.set('lon', String(coords.lon));
  }
  const q = qs.toString();
  return reqJson(`/commerce/restaurants/${encodeURIComponent(restaurantId)}${q ? `?${q}` : ''}`);
}

export async function fetchCommerceCategories(): Promise<{
  categories: Array<{ name: string; item_count: number }>;
}> {
  return reqJson('/commerce/categories');
}

export async function quoteCommerceCart(payload: {
  restaurant_id: string;
  items: Array<{
    item_id: string;
    quantity: number;
    variant_id?: string;
    addon_ids?: string[];
    special_instructions?: string;
  }>;
  delivery_mode: string;
  promo_code?: string;
  destination_lat?: number;
  destination_lon?: number;
}): Promise<{
  restaurant_id: string;
  restaurant_name: string;
  pricing: CartQuotePricing;
  delivery_distance_km?: number;
  estimated_delivery_mins?: number;
  serviceable?: boolean;
}> {
  return reqJson('/commerce/cart/quote', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function customerLogin(email: string, password: string) {
  return reqJson<{ access_token: string; user_id: string; entity_id?: string; role: string }>(
    '/auth/login',
    { method: 'POST', body: JSON.stringify({ email, password }) },
  );
}

export async function customerRegister(email: string, password: string, full_name: string) {
  return reqJson<{ access_token: string; user_id: string; entity_id?: string; role: string }>(
    '/auth/register',
    { method: 'POST', body: JSON.stringify({ email, password, full_name }) },
  );
}

export async function createUnifiedOrder(
  token: string,
  payload: {
    restaurant_id: string;
    items: Array<{
      item_id: string;
      quantity: number;
      variant_id?: string;
      addon_ids?: string[];
      special_instructions?: string;
    }>;
    destination_lat: number;
    destination_lon: number;
    destination_label: string;
    delivery_mode: string;
    payment_method: string;
    promo_code?: string;
    scheduled_target_iso?: string;
    idempotency_key?: string;
  },
): Promise<UnifiedOrderDoc> {
  return reqJson('/commerce/orders', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
}

export async function fetchUnifiedOrders(token: string): Promise<{ orders: UnifiedOrderDoc[]; total: number }> {
  return reqJson('/commerce/orders', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function fetchUnifiedOrder(token: string, orderId: string): Promise<UnifiedOrderDoc> {
  return reqJson(`/commerce/orders/${encodeURIComponent(orderId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function advanceUnifiedOrder(
  token: string,
  orderId: string,
  targetStatus: string,
): Promise<UnifiedOrderDoc> {
  return reqJson(`/commerce/orders/${encodeURIComponent(orderId)}/advance`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ target_status: targetStatus }),
  });
}

export async function cancelUnifiedOrder(token: string, orderId: string): Promise<UnifiedOrderDoc> {
  return reqJson(`/commerce/orders/${encodeURIComponent(orderId)}/cancel`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export interface CustomerAddress {
  address_id: string;
  label: string;
  display_address: string;
  lat: number;
  lon: number;
  campus_zone_id: string;
  is_default: boolean;
}

export async function fetchCustomerAddresses(token: string): Promise<{
  addresses: CustomerAddress[];
}> {
  return reqJson('/commerce/addresses', { headers: { Authorization: `Bearer ${token}` } });
}

export async function addCustomerAddress(
  token: string,
  payload: { label: string; display_address: string; lat: number; lon: number; is_default?: boolean },
): Promise<CustomerAddress> {
  return reqJson('/commerce/addresses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
}

export async function fetchCustomerFavorites(token: string): Promise<{ favorites: string[] }> {
  return reqJson('/commerce/favorites', { headers: { Authorization: `Bearer ${token}` } });
}

export async function toggleCustomerFavorite(token: string, restaurantId: string) {
  return reqJson<{ restaurant_id: string; is_favorite: boolean; favorites: string[] }>(
    `/commerce/favorites/${encodeURIComponent(restaurantId)}`,
    { method: 'POST', headers: { Authorization: `Bearer ${token}` } },
  );
}
