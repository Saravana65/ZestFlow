# Responsive Layout Report — `fix/zestflow-web-ui`

## Breakpoint Architecture (`utils/responsive.ts`, `hooks/useResponsive.ts`)
| Breakpoint | Width Range (dp/px) | `contentMaxWidth` | `narrowMaxWidth` | `gridColumns` | `dishColumns` | `horizontalPadding` |
|---|---|---|---|---|---|---|
| `mobile` | `< 768` (360, 393, 430) | `width` | `width` | `1` | `1` | `16` |
| `tablet` | `768 – 1023` (768, 820) | `760` | `720` | `2` | `1` | `20` |
| `laptop` | `1024 – 1439` (1024, 1280, 1366) | `1040` | `720` | `2–3` (`>=1200` -> `3`) | `2` | `24` |
| `desktop` | `>= 1440` (1440, 1920) | `1200` | `720` | `3` | `2` | `24` |

## Updated Components & Screens
- `components/common/ScreenContainer.tsx`: Automatically centers body & ScrollView within `contentMaxWidth` (or `narrowMaxWidth` when `narrow` is set) on wide viewports.
- `components/common/ResponsiveContainer.tsx`: Reusable centering wrapper for custom `SafeAreaView` screens (`app/(tabs)/home.tsx`, etc.).
- `components/common/StickyActionBar.tsx`, `components/cart/CartCheckoutBar.tsx`, `components/checkout/PlaceOrderBar.tsx`: Full-width elevated top border with inner CTA row centered at `contentMaxWidth` on wide screens.
- `components/discovery/RestaurantResultsList.tsx`: Switches cleanly from 1-column mobile list to 2-column (tablet) and 3-column (1200px+) virtualized `FlatList` grid (`key="rest-grid-${gridColumns}"`).
- `app/(tabs)/_layout.tsx`: Centers the bottom navigation bar on wide screens (`maxWidth: 720`, `borderRadius: 20`, `alignSelf: 'center'`).
- `app/(tabs)/home.tsx`, `app/(tabs)/food.tsx`, `app/search.tsx`, `app/restaurant/[id].tsx`, `app/cart.tsx`, `app/checkout.tsx`, `app/connected.tsx`: Centered containers + responsive restaurant/menu grids on tablet/laptop/desktop while keeping mobile (`360px`, `393px`, `430px`) identical.

## Browser evidence

Eight routes at each of the ten target widths reported zero document-level horizontal overflow and no uncaught page errors. The 38-route audit at 390 and 1440 also reported zero failures on the prepared local export. Demo checkout, Campus Pool, scheduling, tracking and review were exercised at 393, 820 and 1440 using disposable browser sessions.

The before screenshots show the existing hosted Demo site. The after screenshots were captured from the local production export. The screenshots are in [web-ui-evidence](web-ui-evidence/). Browser emulation does not verify native Android rendering or gesture behavior.
