import { useSearchStore } from '@/stores/useSearchStore';
import { BadgePill } from "@/components/common/BadgePill";
import { DeliveryLoader } from "@/components/common/DeliveryLoader";
import { AnimatedPressable, AppText, SectionHeader } from "@/components/common";
import { BottomSheet } from "@/components/feedback/BottomSheet";
import { FoodImage } from "@/components/food";
import { StarRatingSelector } from "@/components/reviews/StarRatingSelector";
import { MenuItemCard } from "@/components/restaurant/MenuItemCard";
import { RestaurantCard } from "@/components/restaurant/RestaurantCard";
import { RestaurantNavigationHeader } from "@/components/restaurant/RestaurantNavigationHeader";
import { MenuSearchBar } from "@/components/restaurant/MenuSearchBar";
import { CartItemCard } from "@/components/cart/CartItemCard";
import { EmptyCart } from "@/components/cart/EmptyCart";
import { SavingsCelebration } from "@/components/cart/SavingsCelebration";
import { SavingsSummaryBanner } from "@/components/cart/SavingsSummaryBanner";
import { AnimatedSegmentedControl } from "@/components/motion/AnimatedSegmentedControl";
import { mapBackendRestaurantToMobile, mapBackendMenuItemToMobile } from "@/services/repositories/catalogueMappings";
import { ConfirmationBadge } from "@/components/orders/OrderConfirmationCard";
import { useAppTheme, useResponsive } from "@/hooks";
import { radius, spacing } from "@/theme";
import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { publicDemo } from '@/services/publicDemo';
import { Redirect, router, useFocusEffect } from "expo-router";
import { StickyActionBar } from "@/components/common/StickyActionBar";
import {
  Pulse,
  TrackingMap,
  useOrderUpdates,
} from "@/components/orders/ConnectedUpdates";
import { useConnectionStore } from "@/stores/useConnectionStore";
import {
  customerOrders as api,
  DamagedCheckout,
  Cart,
  CheckoutOptions,
  Receipt,
  Quote,
  Attempt,
  payments,
  Price,
} from "@/services/repositories/customerOrders";
import {
  BackendMenuItem,
  BackendRestaurantSummary,
  BackendCampusLocation,
} from "@/services/api/apiTypes";
import { BackendApiError } from "@/services/api/apiErrors";

const empty: Cart = { restaurant_id: "", location_id: "", items: [] };
const money = (p: number) => "₹" + (p / 100).toFixed(2);
function Action({
  label,
  on,
  selected = false,
}: {
  label: string;
  on: () => void;
  selected?: boolean;
}) {
  const { palette } = useAppTheme();
  return (
    <AnimatedPressable
      accessibilityRole="button"
      onPress={on}
      hapticFeedback
      style={[
        s.action,
        {
          backgroundColor: selected ? palette.brand.primary : palette.surface.warmTint,
          borderColor: selected ? palette.brand.primary : palette.border.subtle,
          borderWidth: 1,
        },
      ]}
    >
      <AppText
        variant="captionBold"
        color={selected ? palette.text.inverse : palette.brand.primary}
      >
        {label}
      </AppText>
    </AnimatedPressable>
  );
}
function Bill({ bill: b }: { bill: Price }) {
  const { palette, getCardDepthStyle } = useAppTheme();
  return (
    <View
      style={[
        s.card,
        getCardDepthStyle('card'),
        { backgroundColor: palette.surface.card, borderColor: palette.border.subtle },
      ]}
    >
      <AppText variant="title" color={palette.text.primary}>{b.restaurant}</AppText>
      <AppText variant="bodySmall" color={palette.text.secondary}>Deliver to {b.location}</AppText>
      <BadgePill
        label={b.delivery_mode === "CAMPUS_POOL" ? "Campus Pool requested" : "Standard delivery"}
        kind={b.delivery_mode === "CAMPUS_POOL" ? "STUDENT_PICK" : "VALUE_MEAL"}
      />
      {!!b.delivery_note && (
        <AppText variant="caption" color={palette.text.secondary}>
          Delivery note: {b.delivery_note}
        </AppText>
      )}
      {!!b.discount_paise && (
        <AppText variant="captionBold" color={palette.status.success}>
          {b.coupons?.join(", ")} savings {money(b.discount_paise)}
        </AppText>
      )}
      {b.items.map((i) => (
        <AppText key={i.menu_item_id} variant="bodySmall" color={palette.text.primary}>
          {i.quantity} × {i.name} · {money(i.amount_paise)}
          {!!i.customization_ids?.length && ` · ${i.customization_ids.map(id =>
            id === "CUTLERY" ? "Include cutlery" : "Pack separately").join(", ")}`}
        </AppText>
      ))}
      <AppText variant="caption" color={palette.text.tertiary}>
        Subtotal {money(b.subtotal_paise)} · Delivery {money(b.delivery_paise)}{" "}
        · Tax {money(b.tax_paise)}
      </AppText>
      <AppText variant="title" color={palette.text.primary}>Total {money(b.total_paise)}</AppText>
    </View>
  );
}
export type ConnectedEntry = "shop" | "menu" | "cart" | "orders" | "detail" | "confirmed";
export function ConnectedFlow({ initialPage = "shop", restaurant, orderId }: {
  initialPage?: ConnectedEntry; restaurant?: string; orderId?: string;
}) {
  const { palette, getCardDepthStyle } = useAppTheme();
  const { isWide, contentMaxWidth, gridColumns, dishColumns } = useResponsive();

  const mode = useConnectionStore((x) => x.operatingMode);
  const [page, setPage] = useState<string>(initialPage);
  const [stores, setStores] = useState<BackendRestaurantSummary[]>([]);
  const [options, setOptions] = useState<CheckoutOptions>();
  const [deliveryNote, setDeliveryNote] = useState("");
  const [places, setPlaces] = useState<BackendCampusLocation[]>([]);
  const [menu, setMenu] = useState<BackendMenuItem[]>([]);
  const [cart, setCart] = useState<Cart>(empty);
  const [undo, setUndo] = useState<Cart>();
  const [pending, setPending] = useState<Attempt>();
  const [quote, setQuote] = useState<Quote>();
  const [payment, pay] = useState("");
  const [history, setHistory] = useState<Receipt[]>([]);
  const [order, show] = useState<Receipt>();
  const [busy, loading] = useState(false);
  const [error, warn] = useState("");
  const [query, search] = useState("");
  const [confirm, ask] = useState(false);
  const [rating, rate] = useState(5);
  const [comment, write] = useState("");
  const [celebrate, setCelebrate] = useState(false);
  const [selectedDish, setSelectedDish] = useState<BackendMenuItem>();
  const menuInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [reviewed, mark] = useState<string[]>([]);
  useEffect(() => {
    write("");
    rate(5);
    ask(false);
  }, [order?.order_id]);
  const stale = useOrderUpdates(
    order,
    mode === "connected" &&
      (page === "detail" || page === "confirmed") &&
      !busy,
    show,
  );
  const [damaged, setDamaged] = useState(false);
  const retryRead = useRef<(() => Promise<void>) | undefined>(undefined);
  const lock = useRef(false);
  async function run(job: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    loading(true);
    warn("");
    retryRead.current = undefined;
    try {
      await job();
    } catch (e) {
      if (e instanceof DamagedCheckout) {
        setDamaged(true);
        warn(e.message);
        return;
      }
      const status = e instanceof BackendApiError ? e.statusCode : 0;
      warn(
        status === 409 && page !== "detail" && page !== "confirmed"
          ? "Cart or quote changed. Check Orders before requesting another quote."
          : status === 409
            ? "The backend rejected this change. Immediate orders cannot be cancelled after kitchen preparation starts."
            : status === 410
              ? "Quote expired. Review a new total."
              : status === 422
                ? "This cart is unavailable. Check items and quantities."
                : status === 401
                  ? "Your customer session expired. Tap Retry to start a fresh session and check Orders."
                  : status === 403
                    ? "Access denied by the backend (unapproved origin or blocked endpoint). Check the deployed preview URL."
                    : status === 502 || status === 503 || status === 504
                      ? "The Render staging backend is waking up or temporarily unavailable. Wait a few seconds and retry."
                      : e instanceof BackendApiError && (e.category === 'TIMEOUT' || e.category === 'OFFLINE')
                        ? e.userMessage
                        : "Could not verify with the server. Your cart is saved. Retry or check Orders.",
      );
    } finally {
      lock.current = false;
      loading(false);
    }
  }
  async function orders() {
    retryRead.current = undefined;
    setHistory([]);
    setPage("orders");
    show(undefined);
    ask(false);
    setHistory(await api.history());
  }
  async function init(first = false) {
    if (mode !== "connected") return;
    if (first && initialPage === "orders") return orders();
    if (first && (initialPage === "detail" || initialPage === "confirmed")) {
      if (!orderId) return orders();
      setPage(initialPage);
      show(await api.detail(orderId));
      return;
    }
    const saved = await api.load();
    if (saved) {
      setCart(saved.cart);
      setDeliveryNote(saved.cart.delivery_note ?? "");
      setPending(saved.pending);
    }
    if (saved?.pending) {
      setPage("cart");
      return;
    }
    if (first && initialPage === "cart" && !saved?.cart.items.length) {
      return;
    }
    if (!(await useConnectionStore.getState().verifyConnection()))
      return warn(useConnectionStore.getState().lastErrorMessage ?? "Customer service unavailable. Retry shortly.");
    const [r, l] = await Promise.all([api.restaurants(), api.locations()]);
    setStores(r);
    try { setOptions(await api.options()); } catch { warn("Checkout options unavailable. Retry before ordering."); }
    setPlaces(l);
    if (first && restaurant) {
      if (!r.some(item => item.restaurant_id === restaurant)) {
        setPage("shop");
        warn("Restaurant is not available in the connected catalogue.");
        return;
      }
      await choose(restaurant, saved?.cart ?? empty);
    } else if (saved?.cart.restaurant_id) {
      setMenu(await api.menu(saved.cart.restaurant_id));
    }
  }
  useEffect(() => {
    void run(() => init(true));
  }, [mode, initialPage, restaurant, orderId]);
  useFocusEffect(React.useCallback(() => {
    if (initialPage === "orders" && mode === "connected") void run(orders);
  }, [initialPage, mode]));
  async function change(next: Cart) {
    if (pending || damaged) return;
    await api.save(next);
    setCart(next);
    setQuote(undefined);
    pay("");
  }
  async function choose(id: string, currentCart = cart) {
    if (damaged || pending) return;
    if (currentCart.items.length && currentCart.restaurant_id !== id) {
      setPage("cart");
      setMenu(await api.menu(currentCart.restaurant_id));
      warn("Remove your current items before switching restaurants.");
      return;
    }
    retryRead.current = () => choose(id, currentCart);
    const items = await api.menu(id);
    retryRead.current = undefined;
    await change({ ...currentCart, restaurant_id: id });
    setMenu(items);
    useSearchStore.getState().addRecentRestaurant(id);
    search("");
    setUndo(undefined);
    setPage("menu");
  }
  function adjust(id: string, n: number) {
    if (n < 0 || !Number.isInteger(n)) return;
    if (n > (cart.items.find(line => line.menu_item_id === id)?.quantity ?? 0) && !menu.find(item => item.item_id === id)?.available) return;
    void run(async () => {
      if (
        n > 10 ||
        cart.items.reduce(
          (a, i) => a + (i.menu_item_id === id ? 0 : i.quantity),
          n,
        ) > 20
      ) {
        warn("Limit of 10 per item and 20 portions per order.");
        return;
      }
      const items = cart.items.filter((i) => i.menu_item_id !== id);
      if (n) items.push({
        ...cart.items.find(item => item.menu_item_id === id),
        menu_item_id: id,
        quantity: n,
      });
      await change({ ...cart, items });
      setUndo(n ? undefined : cart);
    });
  }
  async function submit() {
    if (!pending && (!quote || quote.expires_at * 1000 <= Date.now())) {
      setQuote(undefined);
      pay("");
      setPage("cart");
      warn("Quote expired. Review a new total.");
      return;
    }
    const attempt = pending || api.attempt(cart, quote!, payment);
    await api.save(cart, attempt);
    setPending(attempt);
    try {
      const result = await api.submit(attempt);
      const cleared = { ...empty, location_id: cart.location_id };
      await api.save(cleared);
      ask(false);
      setCart(cleared);
      setDeliveryNote("");
      setPending(undefined);
      setUndo(undefined);
      setQuote(undefined);
      pay("");
      setMenu([]);
      show(result);
      setPage("confirmed");
      router.replace(`/order-confirmation/${result.order_id}`);
    } catch (e) {
      if (
        e instanceof BackendApiError &&
        [409, 410, 422].includes(e.statusCode || 0)
      ) {
        await api.save(cart);
        setPending(undefined);
        setQuote(undefined);
        setPage("cart");
      }
      throw e;
    }
  }
  const menuComplete = cart.items.every(line => menu.some(item => item.item_id === line.menu_item_id));
  const count = cart.items.reduce((n, i) => n + i.quantity, 0);
  const preview = cart.items.reduce(
    (n, i) =>
      n +
      i.quantity *
        (menu.find((m) => m.item_id === i.menu_item_id)?.price_inr || 0),
    0,
  );
  const match = (n: string) =>
    n.toLowerCase().includes(query.trim().toLowerCase());
  if (publicDemo) return <Redirect href="/home" />;
  if (mode !== "connected")
    return (
      <SafeAreaView>
        <Action
          label="Enable Connected Mode"
          on={() => useConnectionStore.getState().setOperatingMode("connected")}
        />
        <Action label="Back to demo" on={() => router.replace("/home")} />
      </SafeAreaView>
    );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.background.canvas }}>
      {page === "menu" && stores.find(item => item.restaurant_id === cart.restaurant_id) ? (
        <RestaurantNavigationHeader
          restaurant={mapBackendRestaurantToMobile(stores.find(item => item.restaurant_id === cart.restaurant_id)!)}
          onBackPress={() => router.canGoBack() ? router.back() : router.replace("/home")}
          onSearchPress={() => menuInput.current?.focus()}
        />
      ) : <View
        style={[
          s.row,
          {
            backgroundColor: palette.surface.card,
            borderBottomWidth: 1,
            borderBottomColor: palette.border.subtle,
            paddingHorizontal: spacing.md,
          },
        ]}
      >
        <Action label="Home" on={() => router.replace("/home")} />
        <Action
          label="Restaurants"
          on={() =>
            run(async () => {
              setPage("shop");
              search("");
              if (!stores.length) await init();
            })
          }
        />
        <Action
          label={"Cart · " + count}
          on={() =>
            run(async () => {
              search("");
              setPage("cart");
              if (!places.length && !pending) await init();
            })
          }
        />
        <Action label="Orders" on={() => run(orders)} />
        <Action label="Settings" on={() => router.replace("/settings")} />
      </View>}
      <ScrollView
        contentContainerStyle={[
          s.body,
          isWide ? { maxWidth: contentMaxWidth, width: "100%", alignSelf: "center" } : undefined,
        ]}
        key={page}
      >
        <AppText variant="overline" color={palette.brand.primary}>
          ZESTFLOW / CONNECTED SIMULATION
        </AppText>
        <AppText variant="h1" color={palette.text.primary}>
          {
            (
              {
                shop: "Campus restaurants",
                menu: "Choose your dishes",
                cart: "Your cart",
                quote: "Review your total",
                orders: "Your orders",
                confirmed: "Order confirmed ✓",
                detail: "Order details",
              } as Record<string, string>
            )[page]
          }
        </AppText>
        {busy && <DeliveryLoader message="Syncing with ZestFlow logistics..." />}
        {!!error && (
          <View style={s.card}>
            <AppText variant="bodySmall" color={palette.status.error} accessibilityRole="alert">{error}</AppText>
            <Action
              label="Retry"
              on={() =>
                run(
                  retryRead.current ??
                    (page === "orders"
                      ? orders
                      : order && (page === "detail" || page === "confirmed")
                        ? async () => show(await api.detail(order.order_id))
                        : pending
                          ? submit
                          : () => init(true)),
                )
              }
            />
          </View>
        )}
        {damaged && (
          <Action
            label="Discard unreadable cart"
            on={() =>
              run(async () => {
                await api.save(empty);
                setDamaged(false);
                setCart(empty);
                setPending(undefined);
                setPage("shop");
                await init();
              })
            }
          />
        )}
        {pending && !busy && (
          <Action label="Recover submitted order" on={() => run(submit)} />
        )}
        {page === "shop" && (
          <>
            <TextInput
              style={[
                s.card,
                {
                  backgroundColor: palette.surface.card,
                  borderColor: palette.border.subtle,
                  color: palette.text.primary,
                },
              ]}
              placeholder="Search restaurants"
              placeholderTextColor={palette.text.tertiary}
              value={query}
              onChangeText={search}
            />
            <View
              style={{
                flexDirection: isWide ? "row" : "column",
                flexWrap: "wrap",
                gap: spacing.md,
              }}
            >
              {stores
                .filter((r) => match(r.name))
                .map((r) => (
                  <View key={r.restaurant_id} style={{ width: isWide ? (gridColumns >= 3 ? "31.5%" : "48%") : "100%" }}>
                    <RestaurantCard restaurant={mapBackendRestaurantToMobile(r)}
                      onPress={() => run(() => choose(r.restaurant_id))} />
                  </View>
                ))}
            </View>
          </>
        )}
        {page === "menu" && (
          <View style={s.card}>
            <AppText variant="h2">{stores.find(item => item.restaurant_id === cart.restaurant_id)?.name}</AppText>
            <AppText variant="bodySmall" color={palette.text.secondary}>{stores.find(item => item.restaurant_id === cart.restaurant_id)?.cuisine_categories.join(" · ")}</AppText>
            <Pulse id={cart.restaurant_id} />
          </View>
        )}
        {page === "menu" && (
          <MenuSearchBar value={query} onChangeText={search}
            restaurantName={stores.find(item => item.restaurant_id === cart.restaurant_id)?.name ?? "restaurant"}
            inputRef={menuInput} />
        )}
        {(page === "menu" || page === "cart") && !pending && (
          <>
            <Text>
              Campus Pool shares a delivery when compatible orders match.
            </Text>
            {Array.from(new Set(menu
              .filter(item => page === "cart" ? cart.items.some(line => line.menu_item_id === item.item_id) : match(item.name))
              .map(item => item.category))).map(category => (
              <View key={category} style={{ gap: 10 }}>
                {page === "menu" && <SectionHeader title={category} />}
                <View
                  style={{
                    flexDirection: isWide && page === "menu" && dishColumns > 1 ? "row" : "column",
                    flexWrap: "wrap",
                    gap: spacing.md,
                  }}
                >
                {menu.filter(item => item.category === category).map((i) => {
              const n =
                cart.items.find((x) => x.menu_item_id === i.item_id)
                  ?.quantity || 0;
              if (page === "cart" ? !n : !match(i.name)) return null;
              return (
                <View
                  style={[
                    s.card,
                    getCardDepthStyle("card"),
                    {
                      backgroundColor: palette.surface.card,
                      borderColor: palette.border.subtle,
                      width: isWide && page === "menu" && dishColumns > 1 ? "48.5%" : "100%",
                    },
                  ]}
                  key={i.item_id}
                >
                  {page === "menu" ? (
                    <MenuItemCard item={mapBackendMenuItemToMobile(i)}
                      onPressDish={() => setSelectedDish(i)}
                      controlledQuantity={{ quantity: n, onChange: next => adjust(i.item_id, next) }} />
                  ) : (
                    <CartItemCard line={{
                      id: i.item_id, restaurantId: i.restaurant_id, foodItem: mapBackendMenuItemToMobile(i),
                      quantity: n, selections: [], canonicalCustomizationKey: "",
                      baseUnitPrice: i.price_inr, customizationAdjustment: 0,
                      unitPrice: i.price_inr, lineTotal: n * i.price_inr,
                      createdAtIso: "", updatedAtIso: "",
                    }} onIncrement={() => adjust(i.item_id, n + 1)}
                      onDecrement={() => adjust(i.item_id, n - 1)} onRemove={() => adjust(i.item_id, 0)} />
                  )}
                  {!!n && Object.entries(options?.customizations ?? {}).map(([id, label]) => {
                    const item = cart.items.find(line => line.menu_item_id === i.item_id)!;
                    const selections = item.customization_ids ?? [];
                    return (
                      <Action key={id} label={label} selected={selections.includes(id)}
                        on={() => run(() => change({ ...cart, items: cart.items.map(line =>
                          line.menu_item_id !== i.item_id ? line : {
                            ...line, customization_ids: selections.includes(id)
                              ? selections.filter(value => value !== id) : [...selections, id],
                          }) }))} />
                    );
                  })}
                </View>
              );
                })}
                </View>
              </View>
            ))}
            {undo && (
              <Action
                label="Undo removal"
                on={() =>
                  run(async () => {
                    await change(undo);
                    setUndo(undefined);
                  })
                }
              />
            )}
            {page === "cart" &&
              (count ? (
                <>
                  <Action label="Add more dishes" on={() => setPage("menu")} />
                  <Text style={s.title}>Delivery mode</Text>
                  <AnimatedSegmentedControl
                    options={[{ key: "STANDARD", label: "Standard Delivery" }, { key: "CAMPUS_POOL", label: "Campus Pool" }]}
                    selectedKey={cart.delivery_mode ?? "STANDARD"}
                    onSelect={delivery_mode => run(() => change({ ...cart, delivery_mode }))} />
                  <Text style={s.title}>Delivery timing</Text>
                  <Action label="Deliver now" selected={cart.delivery_timing !== "SCHEDULED"}
                    on={() => run(() => change({ ...cart, delivery_timing: "IMMEDIATE",
                      scheduled_at: null, delay_minutes: null }))} />
                  <Action label="Pick scheduled time" on={() => run(async () => setOptions(await api.options()))} />
                  {options?.slots.map(slot => (
                    <Action key={slot}
                      label={new Date(slot).toLocaleString("en-IN", {
                        timeZone: "Asia/Kolkata", weekday: "short", hour: "numeric", minute: "2-digit",
                      }) + " IST"}
                      selected={cart.scheduled_at === slot}
                      on={() => run(() => change({ ...cart, delivery_timing: "SCHEDULED",
                        scheduled_at: slot, delay_minutes: null }))} />
                  ))}
                  {cart.scheduled_at && <Text>Selected campus time: {cart.scheduled_at}</Text>}
                  <Text style={s.title}>Delivery instructions</Text>
                  <TextInput style={s.card} value={deliveryNote} maxLength={140}
                    onChangeText={setDeliveryNote} placeholder="Campus gate or hostel drop note" />
                  <Text style={s.title}>Apply coupon</Text>
                  {options?.coupons.map(({ code, label, minimum_paise }) => (
                    <Action key={code} label={code} selected={cart.coupon === code}
                      on={() => run(async () => {
                        if (cart.coupon !== code && preview * 100 < minimum_paise) {
                          warn(`${label} on orders of ${money(minimum_paise)} or more.`);
                          return;
                        }
                        await change({ ...cart, coupon: cart.coupon === code ? null : code });
                      })} />
                  ))}
                  <Text>Only scheduled orders on hold can be cancelled.</Text>
                  <Text style={s.title}>Delivery location</Text>
                  {places.map((l) => (
                    <Action
                      key={l.location_id}
                      label={l.name}
                      selected={cart.location_id === l.location_id}
                      on={() =>
                        run(() =>
                          change({ ...cart, location_id: l.location_id }),
                        )
                      }
                    />
                  ))}
                </>
              ) : (
                !busy && <EmptyCart onBrowseFood={() => router.replace("/food")} onExploreHome={() => router.replace("/home")} />
              ))}
          </>
        )}
        {page === "quote" && quote && (
          <>
            <SavingsCelebration visible={celebrate} savingsAmount={quote.discount_paise / 100} couponCode={quote.coupons?.[0] ?? ""} onDismiss={() => setCelebrate(false)} />
            <SavingsSummaryBanner couponSavings={quote.discount_paise / 100} poolingSavings={0} />
            <Bill bill={quote} />
            {quote.target_time && (
              <Text>Simulation target {quote.target_time}</Text>
            )}
            <Text>
              Valid until{" "}
              {new Date(quote.expires_at * 1000).toLocaleTimeString()} · No real
              payment
            </Text>
            {payments.map((p) => (
              <Action
                key={p}
                label={p}
                selected={payment === p}
                on={() => {
                  if (!pending) pay(p);
                }}
              />
            ))}
          </>
        )}
        {page === "orders" && (
          <>
            <Action label="Refresh orders" on={() => run(orders)} />
            {!history.length && !busy && !error && (
              <Text>No connected orders yet.</Text>
            )}
            {history.map((o) => (
              <View style={s.card} key={o.order_id}>
                <Text style={s.title}>
                  {o.restaurant} · {money(o.total_paise)}
                </Text>
                <Text>{o.order_id}</Text>
                <Text>{o.state}</Text>
                <Action
                  label="View details"
                  on={() =>
                    run(async () => {
                      retryRead.current = async () => {
                        show(await api.detail(o.order_id));
                        setPage("detail");
                        retryRead.current = undefined;
                      };
                      router.push(`/orders/${o.order_id}`);
                      retryRead.current = undefined;
                    })
                  }
                />
              </View>
            ))}
          </>
        )}
        {(page === "detail" || page === "confirmed") && order && (
          <>
            {page === "confirmed" && <ConfirmationBadge />}
            <Text selectable>{order.order_id}</Text>
            <Text style={s.title}>
              {order.live ? "" : "Last recorded · "}
              {order.state}
            </Text>
            <SavingsSummaryBanner couponSavings={order.discount_paise / 100} poolingSavings={0} />
            <Bill bill={order} />
            {order.target_time && (
              <Text>Simulation target {order.target_time}</Text>
            )}
            <Text>
              Campus Food Pooling{" "}
              {order.is_pooled ? "- Matched" : "- No match recorded"}
            </Text>
            <Text>
              {order.payment} ·{" "}
              {new Date(order.created_at * 1000).toLocaleString()}
            </Text>
            {stale && (
              <Text accessibilityRole="alert">
                Connection lost. Showing last known status and retrying.
              </Text>
            )}
            {!stale &&
              order.live &&
              !["DELIVERED", "CANCELLED"].includes(order.state) &&
              !!order.eta_mins && (
                <Text>Estimated {Math.ceil(order.eta_mins)} min</Text>
              )}
            <Action
              label="Refresh status"
              on={() => run(async () => show(await api.detail(order.order_id)))}
            />
            {order.live && order.state === "SCHEDULED_HOLD" && (
              <Action
                label={confirm ? "Confirm cancellation" : "Cancel order"}
                on={() =>
                  confirm
                    ? run(async () => {
                        ask(false);
                        show(await api.cancel(order.order_id));
                      })
                    : ask(true)
                }
              />
            )}
            {confirm && <Action label="Keep order" on={() => ask(false)} />}
            {page === "confirmed" ? (
              <Action label="Track delivery" on={() => router.push(`/tracking/${order.order_id}`)} />
            ) : (
              <TrackingMap order={order} />
            )}
            {order.state === "DELIVERED" && (
              <>
                <Pulse key={reviewed.length} id={order.restaurant_id} />
                {reviewed.includes(order.order_id) ? (
                  <Text>Review submitted</Text>
                ) : (
                  order.live && (
                    <>
                      <Text style={s.title}>Rate the restaurant</Text>
                      <StarRatingSelector value={rating} onChange={rate} />
                      <TextInput
                        style={s.card}
                        placeholder="Write a review"
                        value={comment}
                        maxLength={500}
                        onChangeText={write}
                      />
                      {comment.trim().length >= 3 && (
                        <Action
                          label="Submit review"
                          on={() =>
                            run(async () => {
                              await api.review(
                                order.order_id,
                                rating,
                                comment.trim(),
                              );
                              mark((list) => [...list, order.order_id]);
                              write("");
                            })
                          }
                        />
                      )}
                    </>
                  )
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
      {selectedDish && <BottomSheet visible onClose={() => setSelectedDish(undefined)} title={selectedDish.name}>
        <FoodImage uri={selectedDish.image_url} aspectRatio={2} />
        <AppText variant="title">{money(Math.round(selectedDish.price_inr * 100))}</AppText>
        <AppText variant="bodySmall">{selectedDish.description}</AppText>
        <AppText variant="caption">Estimated preparation: {selectedDish.estimated_kpt_mins} mins</AppText>
        {selectedDish.available && <Action label="Add item" on={() => {
          adjust(selectedDish.item_id, (cart.items.find(item => item.menu_item_id === selectedDish.item_id)?.quantity ?? 0) + 1);
          setSelectedDish(undefined);
        }} />}
      </BottomSheet>}
      {page === "menu" && !!count && (
        <StickyActionBar
          primaryLabel="View cart"
          priceLabel={menuComplete ? "~ " + money(Math.round(preview * 100)) : "Checking items"}
          onPrimaryPress={() => router.push("/cart")}
        />
      )}
      {page === "cart" && !!count && !pending && (
        <StickyActionBar
          primaryLabel="Get quote"
          primaryDisabled={!cart.location_id || !menuComplete || !options || busy}
          priceLabel={menuComplete ? "~ " + money(Math.round(preview * 100)) : "Checking items"}
          primaryLoading={busy}
          onPrimaryPress={() =>
            run(async () => {
              const next = { ...cart, delivery_note: deliveryNote.trim() };
              await change(next);
              const accepted = await api.quote(next);
              setQuote(accepted);
              setCelebrate(accepted.discount_paise > 0);
              pay("");
              setPage("quote");
            })
          }
        />
      )}
      {page === "quote" && quote && (
        <StickyActionBar
          primaryLabel={pending ? "Recover order" : "Place Order"}
          priceLabel={money(quote.total_paise)}
          primaryDisabled={!payment || busy}
          primaryLoading={busy}
          onPrimaryPress={() => run(submit)}
        />
      )}
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  body: { padding: 20, gap: 14, paddingBottom: 80 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    flexWrap: "wrap",
    gap: 6,
    paddingVertical: 5,
  },
  card: {
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: "#efe2d7",
    borderRadius: 18,
    backgroundColor: "white",
  },
  heading: { fontSize: 27, fontWeight: "800", color: "#242021" },
  title: { fontSize: 17, fontWeight: "700", color: "#302625" },
  tag: { fontSize: 11, fontWeight: "800", letterSpacing: 1, color: "#ab360f" },
  action: {
    paddingVertical: 11,
    paddingHorizontal: 10,
    backgroundColor: "#ffeadd",
    borderRadius: 14,
    alignItems: "center",
  },
  selected: { backgroundColor: "#b4380b" },
});
