import { hostedWeb } from '@/services/publicDemo';
import { Platform } from "react-native";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiClient } from "../api/apiClient";
import { getBackendApiConfig, PRODUCTION_BACKEND_URL } from "../api/apiConfig";
import { BackendApiError } from "../api/apiErrors";
import {
  validateRestaurantsListResponse,
  validateRestaurantMenuResponse,
  validateCampusLocationsResponse,
} from "../api/apiResponseValidation";

export interface CheckoutOptions {
  slots: string[];
  customizations: Record<string, string>;
  coupons: { code: string; minimum_paise: number; label: string }[];
}

export interface Cart {
  delivery_mode?: "STANDARD" | "CAMPUS_POOL";
  scheduled_at?: string | null;
  coupon?: string | null;
  delivery_note?: string;
  delivery_timing?: "SCHEDULED" | "IMMEDIATE";
  delay_minutes?: 60 | 90 | null;
  restaurant_id: string;
  location_id: string;
  items: { menu_item_id: string; quantity: number; customization_ids?: string[] }[];
}
export interface Price {
  delivery_mode?: Cart["delivery_mode"];
  scheduled_at?: string | null;
  delivery_note?: string;
  coupons?: string[];
  timing?: "SCHEDULED" | "IMMEDIATE";
  target_time?: string | null;
  delay_minutes?: 60 | 90 | null;
  restaurant: string;
  location: string;
  restaurant_id: string;
  location_id: string;
  pickup: number[];
  drop: number[];
  items: (Cart["items"][number] & {
    name: string;
    unit_paise: number;
    amount_paise: number;
  })[];
  total_paise: number;
  subtotal_paise: number;
  discount_paise: number;
  tax_paise: number;
  delivery_paise: number;
}
export interface Quote extends Price {
  quote_id: string;
  expires_at: number;
}
export interface Receipt extends Price {
  is_pooled?: boolean;
  rider?: number[] | null;
  order_id: string;
  state: string;
  live: boolean;
  created_at: number;
  eta_mins: number | null;
  payment: string;
}
export type Attempt = {
  cart: Cart;
  quote_id: string;
  payment: string;
  key: string;
  acceptedTotal?: number;
};
export const payments = [
  "Demo UPI",
  "Demo Card",
  "Demo Wallet",
  "Demo Cash on Delivery",
];
const url = getBackendApiConfig().baseUrl;
const prefix = "/v1/customer";
const web = Platform.OS === "web";
const storage = "checkout.v1." + url;
const tokenKey = "checkout." + url.replace(/[^a-zA-Z0-9]/g, "_");
const identifier = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(value);
function validCart(cart: Cart) {
  return (
    !!cart &&
    (cart.delivery_mode === undefined || ["STANDARD", "CAMPUS_POOL"].includes(cart.delivery_mode)) &&
    (cart.delivery_note === undefined || (typeof cart.delivery_note === "string" && cart.delivery_note.length <= 140)) &&
    (cart.coupon == null || ["STUDENT10", "CAMPUS50"].includes(cart.coupon)) &&
    (cart.scheduled_at != null
      ? typeof cart.scheduled_at === "string" && cart.scheduled_at.length <= 40 &&
        Number.isFinite(Date.parse(cart.scheduled_at)) && cart.delay_minutes == null &&
        cart.delivery_timing === "SCHEDULED"
      : cart.delay_minutes == null
      ? !cart.delivery_timing || cart.delivery_timing === "IMMEDIATE"
      : [60, 90].includes(cart.delay_minutes) &&
        cart.delivery_timing === "SCHEDULED") &&
    (cart.restaurant_id === "" || identifier(cart.restaurant_id)) &&
    (cart.location_id === "" || identifier(cart.location_id)) &&
    Array.isArray(cart.items) &&
    cart.items.length <= 10 &&
    (!cart.items.length || !!cart.restaurant_id) &&
    cart.items.every(
      (i) =>
        identifier(i?.menu_item_id) &&
        Number.isInteger(i.quantity) &&
        i.quantity > 0 &&
        i.quantity <= 10 &&
        (i.customization_ids === undefined ||
          (Array.isArray(i.customization_ids) && i.customization_ids.length <= 2 &&
           new Set(i.customization_ids).size === i.customization_ids.length &&
           i.customization_ids.every(id => ["CUTLERY", "SEPARATE_PACKING"].includes(id)))),
    ) &&
    new Set(cart.items.map((i) => i.menu_item_id)).size === cart.items.length &&
    cart.items.reduce((sum, i) => sum + i.quantity, 0) <= 20
  );
}
function matches(a: Cart, b: Cart) {
  return (
    a.restaurant_id === b.restaurant_id &&
    a.location_id === b.location_id &&
    (a.scheduled_at ?? null) === (b.scheduled_at ?? null) &&
    (a.delivery_mode ?? "STANDARD") === (b.delivery_mode ?? "STANDARD") &&
    (a.delivery_note ?? "") === (b.delivery_note ?? "") &&
    (a.coupon ?? null) === (b.coupon ?? null) &&
    (a.delay_minutes ?? null) === (b.delay_minutes ?? null) &&
    a.items.length === b.items.length &&
    a.items.every(
      (i, k) =>
        i.menu_item_id === b.items[k].menu_item_id &&
        i.quantity === b.items[k].quantity &&
        JSON.stringify(i.customization_ids ?? []) === JSON.stringify(b.items[k].customization_ids ?? []),
    )
  );
}
function matchesPricedCart(cart: Cart, price: Price) {
  if (price.coupons && price.coupons.length > 1) return false;
  return matches(cart, { ...price, coupon: price.coupons?.[0] });
}

export class DamagedCheckout extends Error {}
export function restoreCheckout(
  raw: string | null,
): { cart: Cart; pending?: Attempt } | null {
  if (raw === null) return null;
  try {
    const { cart, pending } = JSON.parse(raw);
    if (!validCart(cart)) throw Error();
    if (
      pending &&
      (!cart.items.length ||
        !cart.location_id ||
        !validCart(pending.cart) ||
        !matches(cart, pending.cart) ||
        !identifier(pending.key) ||
        pending.key.length < 16 ||
        !identifier(pending.quote_id) ||
        !payments.includes(pending.payment) ||
        (pending.acceptedTotal !== undefined &&
          (!Number.isSafeInteger(pending.acceptedTotal) ||
            pending.acceptedTotal <= 0)))
    )
      throw Error();
    return { cart, pending: pending || undefined };
  } catch {
    throw new DamagedCheckout(
      "Saved checkout is unreadable. Check Orders before starting another cart.",
    );
  }
}
export function validatePrice<T extends Price>(data: T) {
  if (
    !validCart({ ...data, delivery_timing: data?.timing }) ||
    (data.delay_minutes != null &&
      (!data.target_time || !Number.isFinite(Date.parse(data.target_time)))) ||
    !data.items.length ||
    !data.location_id ||
    typeof data.restaurant !== "string" ||
    typeof data.location !== "string" ||
    ![
      data.subtotal_paise,
      data.discount_paise,
      data.delivery_paise,
      data.tax_paise,
      data.total_paise,
    ].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    data.discount_paise > data.subtotal_paise ||
    !data.items.every(
      (i) =>
        typeof i.name === "string" &&
        Number.isSafeInteger(i.amount_paise) &&
        i.unit_paise > 0 &&
        Number.isSafeInteger(i.unit_paise) &&
        i.quantity > 0 &&
        i.unit_paise * i.quantity === i.amount_paise,
    ) ||
    data.items.reduce((s, i) => s + i.amount_paise, 0) !==
      data.subtotal_paise ||
    data.subtotal_paise +
      data.delivery_paise +
      data.tax_paise -
      data.discount_paise !==
      data.total_paise ||
    !Number.isSafeInteger(data.total_paise)
  )
    throw new Error("Invalid price response");
  return data;
}
function receipt(r: Receipt, id?: string) {
  if (
    !identifier(r?.order_id) ||
    (id && id !== r.order_id) ||
    typeof r.state !== "string" ||
    !r.state ||
    (r.eta_mins != null && (!Number.isFinite(r.eta_mins) || r.eta_mins < 0))
  )
    throw new Error("Missing order confirmation");
  return validatePrice(r);
}
const options = { includeSessionHeader: false, customer: true };
let opening: Promise<string> | undefined;
async function open() {
  if (
    !url ||
    new URL(url).hostname === new URL(PRODUCTION_BACKEND_URL).hostname
  )
    throw new Error("Select the integration server");
  if (web) {
    await apiClient.post(prefix + "/session", {}, options);
    return "";
  }
  const stored = await SecureStore.getItemAsync(tokenKey);
  if (stored) return stored;
  const { token } = await apiClient.post<{ token: string }>(
    prefix + "/session?native=true",
    {},
    options,
  );
  await SecureStore.setItemAsync(tokenKey, token);
  return token;
}
async function request<T>(
  path: string,
  body?: unknown,
  key?: string,
  allowSessionRetry = true,
): Promise<T> {
  opening ??= open().finally(() => {
    opening = undefined;
  });
  const token = await opening;
  const opts = { ...options, token, key, timeoutMs: 35000 };
  try {
    return await (body === undefined
      ? apiClient.get<T>(prefix + path, opts)
      : apiClient.post<T>(prefix + path, body, opts));
  } catch (e) {
    if (e instanceof BackendApiError && e.statusCode === 401) {
      if (!web) {
        await SecureStore.deleteItemAsync(tokenKey);
      }
      // Retry safe GET reads once after refreshing the customer session
      if (allowSessionRetry && body === undefined) {
        opening = undefined;
        return request<T>(path, undefined, undefined, false);
      }
    }
    throw e;
  }
}
export const customerOrders = {
  options: () => request<CheckoutOptions>("/options"),
  restaurants: async () =>
    (
      await apiClient.get("/restaurants", {
        includeSessionHeader: false,
        validate: validateRestaurantsListResponse,
      })
    ).restaurants,
  locations: async () =>
    (
      await apiClient.get("/locations", {
        includeSessionHeader: false,
        validate: validateCampusLocationsResponse,
      })
    ).locations,
  menu: async (id: string) =>
    (
      await apiClient.get("/restaurants/" + encodeURIComponent(id) + "/menu", {
        includeSessionHeader: false,
        validate: validateRestaurantMenuResponse,
      })
    ).items,
  async quote(cart: Cart) {
    const q = validatePrice(await request<Quote>("/quotes", cart));
    if (
      !matchesPricedCart(cart, q) ||
      !identifier(q.quote_id) ||
      !Number.isFinite(q.expires_at) ||
      !(q.expires_at > Date.now() / 1000)
    )
      throw new Error("Invalid or expired quote");
    return q;
  },
  review: (id: string, rating: number, review_text: string) =>
    request("/orders/" + encodeURIComponent(id) + "/reviews", {
      rating,
      review_text,
    }),
  watch: async (id: string, update: (data: Receipt) => void) => {
    const token = hostedWeb ? "" : await open();
    const endpoint =
      url.replace(/^http/, "ws") +
      prefix +
      "/orders/" +
      encodeURIComponent(id) +
      "/events";
    type NativeSocket = new (
      url: string,
      protocols: null,
      options: { headers: { Authorization: string } },
    ) => WebSocket;
    const socket = hostedWeb
      ? new WebSocket(endpoint, ["zf.v1", (await request<{ grant: string }>(
          "/orders/" + encodeURIComponent(id) + "/grant", {}
        )).grant])
      : web ? new WebSocket(endpoint)
      : new (WebSocket as unknown as NativeSocket)(endpoint, null, {
          headers: { Authorization: "Bearer " + token },
        });
    socket.onmessage = (event) => {
      try {
        update(receipt(JSON.parse(event.data), id));
      } catch {
        socket.close();
      }
    };
    return socket;
  },
  history: async () =>
    (await request<Receipt[]>("/orders")).map((o) => receipt(o)),
  detail: async (id: string) =>
    receipt(await request<Receipt>("/orders/" + encodeURIComponent(id)), id),
  cancel: async (id: string) =>
    receipt(
      await request<Receipt>(
        "/orders/" + encodeURIComponent(id) + "/cancel",
        {},
      ),
      id,
    ),
  attempt: (cart: Cart, q: Quote, payment: string): Attempt => ({
    cart,
    quote_id: q.quote_id,
    key: Crypto.randomUUID(),
    acceptedTotal: q.total_paise,
    payment,
  }),
  async submit({ key, acceptedTotal, cart, quote_id, payment }: Attempt) {
    const result = receipt(
      await request<Receipt>("/orders", { cart, quote_id, payment }, key),
    );
    if (
      !matchesPricedCart(cart, result) ||
      (acceptedTotal !== undefined && result.total_paise !== acceptedTotal)
    )
      throw Error("Order differs from accepted quote");
    return result;
  },
  load: async () => restoreCheckout(await AsyncStorage.getItem(storage)),
  save: (cart: Cart, pending?: Attempt) =>
    AsyncStorage.setItem(storage, JSON.stringify({ cart, pending })),
};
