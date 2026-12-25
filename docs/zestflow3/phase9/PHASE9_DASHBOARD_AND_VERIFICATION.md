# ZestFlow 3.0 — Phase 9 Fleet Command Centre & Browser Verification

## 1. Dashboard Architecture
- **Route Namespace:** `/command-centre` ([CommandCentrePage.tsx](file:///c:/Users/ssana/Desktop/Swiggy%20Hackathon/ZestFlow-3/frontend/src/features/command-centre/CommandCentrePage.tsx)) lazy-loaded via `React.lazy` in [App.tsx](file:///c:/Users/ssana/Desktop/Swiggy%20Hackathon/ZestFlow-3/frontend/src/app/App.tsx).
- **Bundle Impact:** `CommandCentrePage` builds as a separate `25.26 kB` (`6.76 kB` gzip) chunk; `index` main bundle remains `496.58 kB` (`151.75 kB` gzip).
- **Sections Implemented:** Operations Overview, Fleet Map & Replay (bounded event buffer + scrubber), Simulation Lab (live `/des/run` & `/des/compare`), Food Quality & Profiles (`/quality/profiles`), and ML & System Health (`/ml/predict-eta`, `/ml/models/comparison`, `/des/health`).

## 2. Browser Verification (Playwright Chromium, PostgreSQL Mode)
- Verified `http://localhost:5173/` and `http://localhost:5173/command-centre` against live `uvicorn` (`DATABASE_BACKEND=postgresql`) with **`PLAYWRIGHT_ERRORS: 0 []`**.
- Captured screenshots at desktop (`1440x900`: `cmd_desktop.png`, `cmd_simlab.png`, `cmd_map.png`, `cmd_ml.png`, `customer_home.png`), tablet (`768x1024`: `cmd_tablet.png`), and mobile (`390x844`: `cmd_mobile.png`) in `docs/zestflow3/phase9/screenshots/`.
- **Observed Pre-Existing Customer Home Note:** On `/`, the existing customer `/restaurants` Zod schema reports `Unrecognized keys: "starting_price_inr", "is_veg_only", "available_menu_count"` (customer frontend was preserved untouched per protection rules).
