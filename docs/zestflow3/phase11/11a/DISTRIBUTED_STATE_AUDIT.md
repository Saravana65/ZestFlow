# Distributed State Audit

| Component | Current Classification | Multi-Replica Readiness & Phase 11B Target |
|---|---|---|
| Orders, Assignments, Batching Locks, Auth Users/Refresh Tokens | **Durable DB-backed (PostgreSQL)** | Authoritative state stays in PostgreSQL (`0008`/`0009`); never move to Redis. |
| Rate Limiter (`RateLimiterBackend`) | **Process-local (In-memory)** | Replaceable interface ready for Redis sliding-window in Phase 11B. |
| WebSocket Subscribers (`ConnectionManager`) | **Process-local** | Requires Redis Pub/Sub fan-out in Phase 11B for multi-replica broadcasts. |
| Geocoding/Routing/Environment Caches | **DB-backed + Process-local** | Ephemeral hot cache layer can move to Redis in Phase 11B. |
| Active DES Runs (`_ACTIVE_DES_SIMS`, `_DES_TASKS`) | **Process-local** | Single-worker Uvicorn required until Phase 11B/11C distributed job coordination. |
| ML Artifacts (`ml_inference_service`) | **Stateless read-only once loaded** | Safe across replicas; pre-warming recommended at worker startup. |
