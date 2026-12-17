# ZestFlow — Final Frontend QA & Production Reliability Report

- **Frontend Branch / Commit:** `feat/frontend` (starting `78a9b27`)
- **Backend Reference:** `origin/feat/backend` (`c655038`)
- **Environment Variables:**
  - `VITE_API_BASE_URL` (e.g. `http://127.0.0.1:8000`)
  - `VITE_WS_URL` (e.g. `ws://127.0.0.1:8000/ws/simulation`)

## Verified Functionality

- **Automated Test Suite:** `85/85` passing across `15` test files (`vitest run`).
- **Build & Bundle Optimization:** `tsc --noEmit && vite build` passes with `0` Vite chunk-size warnings (`496.20 kB` / `151.65 kB` gzip initial entry; Leaflet & Simulation Lab deferred via `React.lazy`).
- **Lint & Formatting:** `eslint .` (0 errors, 0 warnings) and `prettier --check .` pass.
- **Core Flows:** Restaurant catalogue, search, campus location selection, immediate & scheduled ordering, Reverse KOT, scheduled cancellation (`POST /orders/{id}/cancel`), terminal `DELIVERED` / `CANCELLED` states, independent `FOOD_ITEM` / `RESTAURANT` reviews with `X-Customer-Session`, Food Pooling, Kitchen Pulse, and Simulation Lab.

## Known Limitations & Backend Dependencies

- Single-corridor OSRM routes retain `route_version` when no alternative street-level path exists.
- Dijkstra comparison in Simulation Lab is educational (no live HTTP benchmark endpoint).
- Automated Playwright headless Chromium binary is unavailable in this local environment; visual verification at mobile/tablet/desktop viewports relies on manual browser inspection.
