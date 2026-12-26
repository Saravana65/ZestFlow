# Concurrency Stress Report

## 1. Shared Transactional Assignment Locks
- Verified via `0008_phase9_shared_locks` and `backend/tests/test_phase10_reliability.py` + Phase 9 concurrency regression tests.
- Simultaneous individual allocation and delivery batching operations coordinate through PostgreSQL transactional locks so an order or rider cannot be double-booked across tables.

## 2. API & WebSocket Concurrent Load
- Under `100` concurrent `httpx` clients (`300` requests), the FastAPI service completed `100%` of requests with `0` HTTP errors (`365.0 RPS`, P95 `660.684 ms`).
- Under `100` concurrent WebSocket connections, `100/100` clients connected cleanly in `235.61 ms`.
