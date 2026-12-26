# Phase 11A Corrective Acceptance

All 4 corrective items from the Phase 11A audit are resolved and verified:
1. **Persistent PostgreSQL Auth:** `AuthRepository` (`zf_users`, `zf_refresh_tokens`, `zf_revoked_access_tokens`, `zf_audit_logs`) persists users, atomic refresh rotation, and logout revocations across restarts and replicas (`cross_replica_auth_verified: true`).
2. **Actual Endpoint Authorization:** `_authorize_operational_request` enforces RBAC on `/routing/compute`, `/allocation/execute`, `/batching/execute`, `/quality/assess-execute`, `/des/*`, and `/ml/predict-eta` (`test_operational_endpoints_enforce_rbac`).
3. **Frontend Auth Integration:** `CommandCentrePage.tsx` includes Sign In / Logout, `authFetch` with `/auth/refresh` renewal, and authenticated WebSocket `?token=` without embedding admin credentials.
4. **Concurrent ML Inference:** Fixed race condition in `MLInferenceService.load()` via `threading.Lock` + startup pre-warming (`0` errors at `c=15` and `c=30`).
