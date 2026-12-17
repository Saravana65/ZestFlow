# Pooling Backend Integration Plan (Phase 17)

`DemoPoolingQuoteProvider` implements `PoolingQuoteProvider` so Phase 17 can swap in `ZestFlowBackendPoolingProvider` without changing UI components.

## Future Backend Responsibilities

- Execute authoritative freshness-constrained routing (A*, GBFS, Dijkstra) and multi-order compatibility on the FastAPI backend.
- Evaluate real-time rider capacity (max 3 orders), dynamic ETA, and cost-sharing quotes.
- Validate quote expiration and fingerprint server-side at order placement.

## Current API Capability Gaps

- No backend changes were made in Phase 10; the existing FastAPI backend does not yet expose a dedicated mobile pooling-quote preview endpoint with TTL & cart-fingerprint tokens, which will be addressed during Phase 17 integration.
