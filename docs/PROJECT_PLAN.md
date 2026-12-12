# ZestFlow — Project Plan

## Problem Statement
Campus food delivery operates in high-density micro-zones with tight hostel gate delivery windows, unpredictable kitchen preparation times (KPT), perishable menu items, and localized road bottlenecks. Static ETAs mislead customers whenever kitchens fall behind or road segments congest.

## Phase 1 Scope (Backend Foundation & Contract Standardization)
- Establish the clean repository architecture separating backend, frontend, shared JSON contracts, and engineering docs.
- Lock down the authoritative REST & WebSocket contract (`docs/API_CONTRACT.md` and `contracts/simulation.schema.json`) so Frontend (Person 2) and Backend (Person 1) can build independently without integration drift.
- Standardize strict Pydantic validation, explicit HTTP error semantics (`404`, `409`, `422`), `Asia/Kolkata` timezone-aware timestamps, and finite-state transitions across orders and riders.
- Deliver a deterministic, tested 1-second simulation engine with fixture-backed demo routes, lifecycle controls (`start`, `pause`, `reset`), and chaos hooks (`traffic`, `kitchen-delay`, `spawn-pool-order`).

## Phase Delivery Summary (Phases 1–10)
- **Phases 1–2:** Standardized REST/WebSocket contract (`API_CONTRACT.md`, `simulation.schema.json`), OpenStreetMap Nominatim geocoding, OSRM routing/matrices, and `aiosqlite` WAL caching.
- **Phases 3–4:** Genuine `heapq` Dijkstra, admissible A*, Greedy Best-First Search (`>= 4` surge switch + A* fallback), geographic clustering, multi-stop pooling, and simulated cost savings.
- **Phases 5–6:** Opt-in `google-genai` food intelligence (`food_profile.py` fallback) and Rolling 48-Hour Exponential Decay Live-Pulse reviews (`sentiment.py`, HMAC `review_integrity.py`).
- **Phases 7–8:** Reverse-scheduled Timely Ordering (`SCHEDULED_HOLD`), 15-min kitchen/delivery slot capacities, piecewise Dynamic ETA, Open-Meteo weather, opt-in TomTom traffic, and cooldown-guarded rerouting.
- **Phases 9–10:** Live full-stack compatibility verification against `origin/feat/frontend` (`99a6acc`), security hardening, `10–100` user load testing, Dockerization, and offline demo readiness.
