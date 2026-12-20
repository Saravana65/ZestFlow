# Phase 20B — Unified customer application

The release combines the Phase 20A authoritative catalogue presentation and the
shared Expo customer screens with the existing protected logistics engine.
The original Vite engineering dashboard remains a separate frontend in
`frontend/`; `frontend-mobile/` is the customer UI for Android and web.

## Integration
- Connected Home, Food, Search, restaurant menu, cart, checkout, confirmation,
  history and tracking use the backend catalogue and scoped customer order
  service. Deep links retain restaurant and order IDs.
- Shared restaurant, menu, quantity, cart, savings, search and rating components
  retain the established ZestFlow design tokens. Controlled quantity actions
  cannot mutate the offline demo cart.
- Campus location selection uses serviceable backend IDs. Search supports
  vegetarian and budget filters. Unavailable connected data is explicitly
  identified rather than replaced with fictional catalogue entries.
- The original session, quote, idempotency, and order-ownership safeguards remain
  in place. The global engineering WebSocket reset regression now tolerates
  already-queued periodic snapshots while requiring the reset state.

## Deployment
The Vercel customer root is `frontend-mobile`, with the existing Expo web
export and asset preparation command, not the Vite dashboard configuration.
For a connected preview, use the approved customer-safe HTTPS backend URL and
`EXPO_PUBLIC_ZESTFLOW_DEFAULT_MODE=connected`, with the preview origin approved
on that backend. Public demo builds default to local demonstration mode.
Do not expose the unrestricted engineering API or admin credentials to clients.

The connected catalogue has five server-side demonstration restaurants;
the 105-restaurant offline catalogue remains separate. The backend is the
source of truth for totals, available options and order lifecycle; unsupported
features are not fabricated. Pooling is automatic, cancellation follows engine
rules, and unavailable road geometry remains explicitly unavailable. Payments
and rider movement are simulations. Some connected screens use shared
components rather than identical offline layouts. No production release,
physical APK rebuild, or hosted-browser confirmation is implied by this merge.

Protected directories: `backend/core/`, `backend/sim/`, `frontend/`,
mobile design tokens and assets. Existing backups and APKs are not modified.
