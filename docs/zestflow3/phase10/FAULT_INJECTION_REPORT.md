# Fault Injection Report

Implemented and verified in `backend/tests/test_phase10_reliability.py` (commit `78aa7ac`, part of `242` passing backend tests):

1. **Missing ML Artifacts -> Rule-Based Fallback:** Removing/pointing away from trained `.joblib`/`.json` artifacts triggers explicit `RULE_BASED_FALLBACK` inference without crashing ETA calculation.
2. **Invalid PostgreSQL URL -> No Silent SQLite Fallback:** Configuring `DATABASE_BACKEND=postgresql` with an unreachable/invalid PostgreSQL DSN raises an explicit database error rather than silently falling back to SQLite.
3. **Malformed `/des/run` Requests:** Invalid scenario/strategy payloads return `404` or `422` validation errors cleanly without mutating simulation state.
4. **Benchmark Endpoint Availability:** `GET /des/benchmarks` returns `200` with structured JSON payload.
