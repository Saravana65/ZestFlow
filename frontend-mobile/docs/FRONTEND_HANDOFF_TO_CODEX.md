# Frontend Handoff to Codex — `fix/zestflow-web-ui`

## Branch & Scope
- **Branch**: `fix/zestflow-web-ui` (branched from `origin/integration/zestflow2` at `a98cea8`).
- **Touched Scope**: Strictly `frontend-mobile/` UI components, responsive utilities/hooks, customer screens, and frontend tests.
- **Untouched**: `backend/`, `frontend/`, `vercel.json`, Render/Vercel proxy configs, and API adapters (`services/api/*`, `services/repositories/customerOrders.ts`).

## Key Files Changed
- `utils/responsive.ts`, `hooks/useResponsive.ts` — Added `ScreenBreakpoint`, `getScreenBreakpoint`, `getResponsiveLayout`, and wide-viewport `getCarouselCardWidth`.
- `components/common/ResponsiveContainer.tsx` — New centered container wrapper for wide viewports.
- `components/common/ScreenContainer.tsx`, `StickyActionBar.tsx`, `components/cart/CartCheckoutBar.tsx`, `components/checkout/PlaceOrderBar.tsx` — Responsive max-width centering on Tablet/Laptop/Desktop.
- `components/discovery/RestaurantResultsList.tsx` — 1/2/3-column responsive `FlatList` grid.
- `app/(tabs)/_layout.tsx` — Centered desktop-friendly tab bar on wide screens.
- `app/(tabs)/home.tsx`, `app/(tabs)/food.tsx`, `app/search.tsx`, `app/restaurant/[id].tsx`, `app/cart.tsx`, `app/checkout.tsx` — Responsive containers, UTF-8 fix in `home.tsx`, `StatusBar` dark-mode fix, and `RestaurantCard` usage for Connected Mode on `home.tsx`.
- `app/connected.tsx`, `components/orders/ConnectedUpdates.tsx` — Visual polish using `useAppTheme()`, `useResponsive()`, `AppText`, `AnimatedPressable`, `BadgePill`, `DeliveryLoader`, `SectionHeader`, and 2/3-column grids without altering API calls.
- `tests/responsiveAndWebUi.test.tsx` — Automated unit/component tests for breakpoints, grids, and responsive containers.

## Notes for Merging with `integration/zestflow2-backend`
- No API contracts or `services/repositories/customerOrders.ts` signatures were modified, so `fix/zestflow-web-ui` should merge cleanly into `integration/zestflow2` alongside Codex's backend integration work.
- All `accessibilityRole`, `accessibilityLabel`, and `testID` attributes used by `scripts/smoke-connected.cjs` and `scripts/smoke-demo.cjs` were preserved.

## Verification handoff

Use the shared simulation branch as the backend source for a coordinated smoke test after review. The UI branch does not require an API migration. Review the Connected screen and ConnectedUpdates first if another branch edited either file.
