# ZestFlow — Final Architecture

```text
Customer Browser / Mobile (Expo React Native + Web)
  https://frontend-mobile-ten.vercel.app
        │
        ├── Connected Mode (Vercel /v1/customer proxy + HttpOnly cookie / Native SecureStore)
        │     ├── REST: /restaurants, /locations, /categories, /search
        │     ├── Auth/Checkout: /v1/customer/session, /options, /quotes, /orders, /cancel, /reviews
        │     └── Live Events: POST /v1/customer/orders/{id}/grant → WSS /v1/customer/orders/{id}/events
        ▼
FastAPI Customer Backend (Render Free Tier)
  https://zestflow-customer-18d.onrender.com
        │
        ├── backend/core/   (A*, GBFS, Dijkstra, pooling & freshness constraints — untouched)
        ├── backend/sim/    (Simulation state machine, Reverse KOT, chaos delays)
        └── SQLite / aiosqlite persistence
        │
Mapping Layer (₹0 API Cost)
  ├── MapLibre GL JS + OpenFreeMap tiles
  ├── OpenStreetMap geographic data
  └── OSRM road route geometry (with explicit offline schematic fallback)
```
