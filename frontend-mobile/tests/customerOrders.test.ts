import {
  customerOrders as api,
  validatePrice,
  Quote,
  payments,
} from "@/services/repositories/customerOrders";
import { apiClient } from "@/services/api/apiClient";
import { useConnectionStore } from "@/stores/useConnectionStore";
jest.mock("expo-secure-store", () => ({
  getItemAsync: async () => "test-only",
}));
jest.mock("expo-crypto", () => ({ randomUUID: () => "test-submission-001" }));
jest.mock("@/services/api/apiConfig", () => ({
  ...jest.requireActual("@/services/api/apiConfig"),
  getBackendApiConfig: () => ({
    baseUrl: "http://localhost:8173",
    defaultMode: "demo",
  }),
}));
const cart = {
  restaurant_id: "r",
  location_id: "l",
  items: [{ menu_item_id: "a", quantity: 2 }],
};
const quote: Quote = {
  ...cart,
  items: [
    { ...cart.items[0], name: "dish", unit_paise: 19900, amount_paise: 39800 },
  ],
  quote_id: "q",
  expires_at: Date.now() / 1000 + 300,
  restaurant: "Shop",
  location: "Gate",
  pickup: [17, 78],
  drop: [17, 78],
  subtotal_paise: 39800,
  discount_paise: 0,
  total_paise: 39800,
  tax_paise: 0,
  delivery_paise: 0,
};
const order = { ...quote, order_id: "ORD_123", state: "KOT_FIRED_PREPARING" };
afterEach(() => jest.restoreAllMocks());
test("server quote total in paise", async () => {
  jest.spyOn(apiClient, "post").mockResolvedValue(quote);
  expect((await api.quote(cart)).total_paise).toBe(39800);
  expect(() => validatePrice({ ...quote, total_paise: 1 })).toThrow();
});
test("expired quote cannot proceed", async () => {
  jest.spyOn(apiClient, "post").mockResolvedValue({ ...quote, expires_at: 1 });
  await expect(api.quote(cart)).rejects.toThrow();
});
test("timeout survives restart and retries the same submission key", async () => {
  const send = jest
    .spyOn(apiClient, "post")
    .mockRejectedValueOnce(new Error("timeout"))
    .mockResolvedValue(order);
  const attempt = api.attempt(cart, quote, payments[0]);
  await api.save(cart, attempt);
  await expect(api.submit(attempt)).rejects.toThrow("timeout");
  const saved = await api.load();
  expect(saved?.cart).toEqual(cart);
  expect((await api.submit(saved!.pending!)).order_id).toBe(order.order_id);
  expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
  expect(send.mock.calls[0][2]?.key).toBe(attempt.key);
});
test("history and detail use the customer boundary", async () => {
  const get = jest
    .spyOn(apiClient, "get")
    .mockResolvedValueOnce([order])
    .mockResolvedValueOnce(order);
  expect(await api.history()).toEqual([order]);
  expect(await api.detail(order.order_id)).toEqual(order);
  expect(get.mock.calls.map((c) => c[0])).toEqual([
    "/v1/customer/orders",
    "/v1/customer/orders/ORD_123",
  ]);
});
test("cancel depends on server confirmation", async () => {
  jest
    .spyOn(apiClient, "post")
    .mockRejectedValueOnce(new Error("conflict"))
    .mockResolvedValue({ ...order, state: "CANCELLED" });
  await expect(api.cancel(order.order_id)).rejects.toThrow("conflict");
  expect((await api.cancel(order.order_id)).state).toBe("CANCELLED");
});
test("no fake confirmation or unsupported payments", async () => {
  jest.spyOn(apiClient, "post").mockResolvedValue(quote);
  await expect(
    api.submit(api.attempt(cart, quote, payments[2])),
  ).rejects.toThrow();
  expect(payments.every((p) => p.startsWith("Demo "))).toBe(true);
});
test("mode changes retain the separate connected cart", async () => {
  await api.save(cart);
  for (const mode of ["connected", "demo", "connected"] as const)
    useConnectionStore.getState().setOperatingMode(mode);
  expect((await api.load())?.cart).toEqual(cart);
});

describe("Phase 18A connected checkout integrity", () => {
  test.each(["{", "null", "{}", '{"cart":{"items":"bad"}}'])(
    "rejects damaged saved state %s",
    (raw) => {
      const {
        restoreCheckout,
      } = require("@/services/repositories/customerOrders");
      expect(() => restoreCheckout(raw)).toThrow("Saved checkout");
    },
  );
  test("never replays an attempt attached to another cart", async () => {
    const pending = api.attempt(cart, quote, payments[0]);
    await api.save({ ...cart, restaurant_id: "other" }, pending);
    await expect(api.load()).rejects.toThrow("Saved checkout");
    await api.save(cart);
  });
  test("rejects a response with a different restaurant", async () => {
    jest
      .spyOn(apiClient, "post")
      .mockResolvedValue({ ...quote, restaurant_id: "unknown" });
    await expect(api.quote(cart)).rejects.toThrow();
  });
  test("rejects negative pricing even if the arithmetic balances", () => {
    expect(() =>
      validatePrice({ ...quote, delivery_paise: -1, total_paise: 39799 }),
    ).toThrow();
  });
  test("rejects changed payable amount after acceptance", async () => {
    jest
      .spyOn(apiClient, "post")
      .mockResolvedValue({ ...order, delivery_paise: 1, total_paise: 39801 });
    await expect(
      api.submit(api.attempt(cart, quote, payments[0])),
    ).rejects.toThrow("differs");
  });
  test("rejects a mismatched status response", async () => {
    jest.spyOn(apiClient, "get").mockResolvedValue(order);
    await expect(api.detail("ORD_999")).rejects.toThrow();
  });
});

test("rejects insecure remote addresses and backend URLs containing credentials or query parameters", () => {
  const { isValidBackendHttpUrl } = jest.requireActual(
    "@/services/api/apiConfig",
  );
  expect(isValidBackendHttpUrl("http://localhost:8173")).toBe(true);
  expect(isValidBackendHttpUrl("http://example.org")).toBe(false);
  expect(isValidBackendHttpUrl("https://user@example.org")).toBe(false);
  expect(isValidBackendHttpUrl("https://example.org/?debug=true")).toBe(false);
});

test("scheduled quote uses server timing and requires a target", async () => {
  const scheduled = {
    ...quote,
    timing: "SCHEDULED" as const,
    delay_minutes: 90 as const,
    target_time: "2026-12-19T12:00:00+05:30",
  };
  jest.spyOn(apiClient, "post").mockResolvedValue(scheduled);
  expect(await api.quote({ ...cart, delivery_timing: "SCHEDULED", delay_minutes: 90 })).toEqual(scheduled);
  expect(() => validatePrice({ ...scheduled, target_time: null })).toThrow();
  await expect(api.quote(cart)).rejects.toThrow();
});


test("a coupon code in the cart matches the applied code on a quote and receipt", async () => {
  const discounted = { ...quote, coupons: ["STUDENT10"], discount_paise: 3980, total_paise: 35820 };
  const couponCart = { ...cart, coupon: "STUDENT10" };
  jest.spyOn(apiClient, "post")
    .mockResolvedValueOnce(discounted)
    .mockResolvedValueOnce({ ...order, ...discounted })
    .mockResolvedValueOnce({ ...discounted, coupons: ["CAMPUS50"] });
  const confirmedQuote = await api.quote(couponCart);
  const result = await api.submit(api.attempt(couponCart, confirmedQuote, payments[0]));
  expect(result.total_paise).toBe(35820);
  await expect(api.quote(couponCart)).rejects.toThrow("Invalid or expired quote");
});
