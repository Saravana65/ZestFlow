# Connected UI Limitations — `fix/zestflow-web-ui`

The following Connected Mode behaviors depend on the existing backend contract (`backend/` and `services/repositories/customerOrders.ts`) and were intentionally NOT altered in `fix/zestflow-web-ui`:

1. **Connected Catalogue Size**: The backend serves 5 Keesara/Hyderabad demo restaurants (`REST_MEHFIL`, `REST_PISTA`, `REST_CREAM`, `REST_TANDOOR`, `REST_NIGHT`) and 5 campus delivery locations, whereas Demo Mode has 105 local restaurants and 22 campus locations.
2. **Connected Multi-Screen State vs. Expo Router Tabs**: `app/connected.tsx` manages `shop`, `menu`, `cart`, `quote`, `orders`, `confirmed`, and `detail` sub-views internally via `useLocalSearchParams` and `customerOrders` API calls. Full decomposition into separate Expo Router routes (`cart.tsx`, `checkout.tsx`, `tracking/[orderId].tsx`) requires backend integration coordination with Codex.
3. **Cart Customizations & Pricing**: Connected Mode customizations (`CUTLERY`, `PACK_SEPARATE`) and quote expiry (`expires_at`) are driven directly by `/restaurants/options` and `/orders/quote` rather than local `useCartStore`.
4. **Public Demo Mode Build Flag**: When `publicDemo` (`EXPO_PUBLIC_ZESTFLOW_PUBLIC_DEMO=true`) is active on demo deployments, `/connected` redirects to `/home` as designed.

The isolated Connected browser run was blocked by Expo Metro watch-mode startup on this host. Full connected checkout and tracking require a rerun on the combined branch. No order was submitted to the public Connected deployment by these tests.
