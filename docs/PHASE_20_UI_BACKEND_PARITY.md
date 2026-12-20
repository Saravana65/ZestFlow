# Phase 20 — customer UI/backend parity, initial catalogue slice

Base: `release/zestflow-final` at `8ff8e77469d8d8fddca3c39a34d7eaf9b0cb4d24`.

## Problem confirmed in source

The previous release does not render the same customer experience in Demo and Connected Modes. Home replaces the restaurant cards and most discovery content with a plain catalogue. Food renders Home instead of its normal screen. Search, restaurant detail, cart, checkout, order history and tracking redirect to `/connected`, where a separate component owns the order flow. A backend-only change cannot fix that navigation.

The backend catalogue has five restaurants, 15 menu items and five campus locations. The offline catalogue has 105 restaurants, 1,078 items and 22 locations; these are different fictional datasets, not interchangeable IDs. Adding them as orderable server records requires a separately reviewed catalogue/coordinate/graph validation step.

## This change

- Add three backward-compatible restaurant summary fields to the existing GET /restaurants, /restaurants/{id}, and /search APIs: starting_price_inr, is_veg_only, available_menu_count. The calculations use the same menu records as server checkout.
- Connected Home renders the existing RestaurantSection and RestaurantCard, preserving the original design components and using only server restaurant records. The vegetarian toggle filters using backend metadata.
- Connected cards show real menu starting prices, estimated kitchen preparation time (not rider ETA), and recent rating only if the server supplies one. Older servers omit unavailable facts instead of using local simulated prices. The Campus Pool badge makes no guaranteed savings claim.
- Demo layout and its data path remain unchanged, as do backend/core, backend/sim and the original Vite frontend.

## Remaining integration (not implemented in this slice)

1. Connect the full discovery and search screens to the customer catalogue; use safe connected cart actions, not the offline cart store. Return errors with Retry, not fabricated empty results.
2. Integrate restaurant menu, dish selection and cart in the existing presentation components. Use the server IDs, supported options, quantities and validation.
3. Replace redirects from checkout/order confirmation/history with connected adapters. Preserve server quote totals, expiry, idempotency, session ownership and automatic pooling constraints. Do not promise discounts, schedules or options not accepted by the server.
4. Integrate order-scoped tracking and dynamic ETA into the existing tracking screen. Expose road geometry only if available, authorized and does not reveal unrelated customers. Perform no new routing inside the frontend.
5. Integrate recent review reads and verified-order review writes through customer-safe endpoints. Keep demo and connected storage isolated.
6. Validate any larger backend catalogue separately; do not treat fictional demo restaurants as verified real businesses.
7. Rehearse all steps against a single shared engine, then configure separate preview deployments with approved origins and secure staging. No main-branch merge, build, paid API or production change is part of this slice.

## Verification commands

- Backend: `python -m pytest tests/test_customer_catalogue_presentation.py tests/test_catalogue_api.py -q`
- Customer app: `npx tsc --noEmit`; `npx jest --runInBand tests/connectedCataloguePresentation.test.tsx tests/phase17bBackendFoundation.test.tsx`
- Inspect git diff against the base for protected source directories and previous APKs before any merge.
