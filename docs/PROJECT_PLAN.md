# ZestFlow — Project Plan

## Problem Statement
Campus food delivery operates in high-density micro-zones with tight hostel gate delivery windows, unpredictable kitchen preparation times (KPT), perishable menu items, and localized road bottlenecks. Static ETAs mislead customers whenever kitchens fall behind or road segments congest.

## Phase 1 Scope (Backend Foundation & Contract Standardization)
- Establish the clean repository architecture separating backend, frontend, shared JSON contracts, and engineering docs.
- Lock down the authoritative REST & WebSocket contract (`docs/API_CONTRACT.md` and `contracts/simulation.schema.json`) so Frontend (Person 2) and Backend (Person 1) can build independently without integration drift.
- Standardize strict Pydantic validation, explicit HTTP error semantics (`404`, `409`, `422`), `Asia/Kolkata` timezone-aware timestamps, and finite-state transitions across orders and riders.
- Deliver a deterministic, tested 1-second simulation engine with fixture-backed demo routes, lifecycle controls (`start`, `pause`, `reset`), and chaos hooks (`traffic`, `kitchen-delay`, `spawn-pool-order`).

## Upcoming Phases
- **Phase 2:** OpenStreetMap Nominatim geocoding, OSRM street polyline routing, SQLite caching, and Gemini Search Grounding for KPT & dish perishability.
- **Phase 3:** Genuine Freshness-Constrained A* and Greedy Best-First Search routing/pooling optimization, plus Rolling 48-Hour Live-Pulse Review scoring.
- **Phase 4:** Live TomTom/weather telemetry (optional), full frontend integration, and end-to-end demo rehearsal.
