# ZestFlow 3.0 — Future Architecture Plan (Post-Phase 2)

> **Status:** Planning document only. None of the future services below are implemented in Phase 2A.  
> **Primary Persistent Store:** PostgreSQL 16 + PostGIS 3.4 (all core relational & spatial state).

## Target Modular Architecture

| Component | Planned Responsibility | Phase Target |
|---|---|---|
| **API Gateway** | Request routing, auth/rate-limiting, CORS enforcement, TLS termination | Phase 11 |
| **Order Management Module** | Order lifecycle, idempotency, state transitions, cancellation | Phase 2–4 |
| **Restaurant Management Module** | Menus, kitchen capacity slots, Reverse KOT scheduling | Phase 2–6 |
| **Delivery Partner Module** | Rider availability, capacity, assignment fairness, telemetry | Phase 4 |
| **Real-Time Tracking Module** | Native WebSocket fan-out (`/ws/simulation`), bounded slow-client eviction | Phase 1 (active), Phase 8–9 |
| **Logistics Optimization Engine** | A*, Dijkstra, GBFS, Campus Pooling, DBSCAN, OR-Tools VRP, XGBoost ETA | Phase 3–7 |
| **Redis (Optional)** | Low-latency ephemeral state, rate-limit counters, pub/sub only if contention warrants | Deferred until measured |
| **RabbitMQ (Optional)** | Asynchronous event bus for decoupled order/KOT/telemetry events | Deferred until measured |

## NoSQL / Wide-Column Evaluation (MongoDB & Cassandra)

- **PostgreSQL + PostGIS** remains the primary source of truth for all transactional, relational, and geospatial data.
- **MongoDB / Cassandra** are **not** needed in Phases 2–10. They may be evaluated later *only* if high-volume unstructured event logs or append-only GPS telemetry outgrow PostgreSQL partitioning.
