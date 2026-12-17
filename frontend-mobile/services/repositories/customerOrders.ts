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

export interface Cart {
  restaurant_id: string;
  location_id: string;
  items: { menu_item_id: string; quantity: number }[];
}
export interface Price {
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
export function validatePrice<T extends Price>(data: T) {
  if (
    !data?.items?.length ||
    !data.items.every(
      (i) =>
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
function receipt(r: Receipt) {
  if (!r?.order_id || !r.state) throw new Error("Missing order confirmation");
  return validatePrice(r);
}
const options = { includeSessionHeader: false, customer: true };
let opening: Promise<string> | undefined;
async function open() {
  if (url === PRODUCTION_BACKEND_URL || !url)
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
async function request<T>(path: string, body?: unknown, key?: string) {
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
    if (!web && e instanceof BackendApiError && e.statusCode === 401)
      await SecureStore.deleteItemAsync(tokenKey);
    throw e;
  }
}
export const customerOrders = {
  restaurants: async () =>
    (
      await apiClient.get("/restaurants", {
        validate: validateRestaurantsListResponse,
      })
    ).restaurants,
  locations: async () =>
    (
      await apiClient.get("/locations", {
        validate: validateCampusLocationsResponse,
      })
    ).locations,
  menu: async (id: string) =>
    (
      await apiClient.get("/restaurants/" + encodeURIComponent(id) + "/menu", {
        validate: validateRestaurantMenuResponse,
      })
    ).items,
  async quote(cart: Cart) {
    const q = validatePrice(await request<Quote>("/quotes", cart));
    if (!q.quote_id || !(q.expires_at > Date.now() / 1000))
      throw new Error("Expired quote");
    return q;
  },
  history: async () => (await request<Receipt[]>("/orders")).map(receipt),
  detail: async (id: string) =>
    receipt(await request<Receipt>("/orders/" + encodeURIComponent(id))),
  cancel: async (id: string) =>
    receipt(
      await request<Receipt>(
        "/orders/" + encodeURIComponent(id) + "/cancel",
        {},
      ),
    ),
  attempt: (cart: Cart, q: Quote, payment: string): Attempt => ({
    cart,
    quote_id: q.quote_id,
    key: Crypto.randomUUID(),
    payment,
  }),
  async submit({ key, ...body }: Attempt) {
    return receipt(await request<Receipt>("/orders", body, key));
  },
  load: async () =>
    JSON.parse((await AsyncStorage.getItem(storage)) || "null") as {
      cart: Cart;
      pending?: Attempt;
    } | null,
  save: (cart: Cart, pending?: Attempt) =>
    AsyncStorage.setItem(storage, JSON.stringify({ cart, pending })),
};
