# Historical Project Audit & Feature Integration Matrix

**Audit Scope:** `main`, `release/zestflow-final`, `integration/production`, `engineering/zestflow-3`, `frontend/` (React/Vite), `frontend-mobile/` (Expo/React Native), and `backend/` (FastAPI).

## Feature Integration Matrix

| Feature / Subsystem | Hackathon (`main` / `release/zestflow-final`) | `frontend-mobile/` | `frontend/` (Web) | `backend/` Status | Phase 13 Resolution |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Restaurant Catalogue** | 5–10 campus restaurants | Full discovery UI | 10 campus restaurants | Hardcoded `CAMPUS_RESTAURANTS` (`catalogue.py`) | Expand to **30 synthetic restaurants, 300+ dishes** with DB persistence (`0011_phase13_unified_commerce`) while preserving original 5–10 fixtures |
| **Multi-Item Cart & Variants** | Single-item web; multi-item mobile | `cart.tsx` + Zustand store | Missing (`selectedItemId` only) | Single-item `/orders/create` & `LifecycleOrderCreateRequest` | Full multi-item cart store (`cartStore.ts`), single-restaurant conflict prompt, variants, add-ons, cooking instructions, integer paise pricing |
| **Checkout & Payment Sim** | Basic checkout | `checkout.tsx` | Missing route | No server-side cart/bill aggregate | Dedicated `/checkout` route, itemized bill (paise), COD & simulated digital payment, immediate/scheduled/pooling modes |
| **Order Aggregate & Persistence** | Process-local `orders` dict | Local + `/orders/create` | Single-item `createOrder` | `order_lifecycle.py` in-memory + single `menu_item_id` | `unified_orders`, `unified_order_items`, `customer_addresses`, `customer_favorites`, `customer_profiles` in PostgreSQL + SQLite fallback |
| **Customer Auth & Profile** | Demo session header | `profile.tsx` | Command Centre sign-in only | `AuthService` (JWT + scrypt) | Customer `/auth/register`, `/auth/login`, `/profile`, `/addresses`, `/favorites`, `/orders/history`, reorder |
| **Navigation & Layout** | Shared sidebar with engineering tabs | Native tab bar | Engineering links mixed into customer nav | Same-origin `/api` prefix | Distinct Customer layout (`Home`, `Search`, `Restaurants`, `Cart`, `Orders`, `Tracking`, `Scheduled`, `Profile`) + separate `/command-centre` engineering layout |
| **Logistics & ML Integration** | OSRM/Pooling/Reverse KOT | Basic tracking | Preview tabs in Command Centre | `ml_inference`, `dbscan`, `allocation`, `batching_vrp`, `freshness`, `advanced_routing` | Unified order checkout triggers conditional pooling -> DBSCAN -> OR-Tools/Hungarian -> Freshness -> Bidirectional A* -> WS tracking -> Command Centre |
