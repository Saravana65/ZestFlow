# Health Probe Verification

- **Backend Probes:**
  - `startupProbe`: `GET /health/live` (`failureThreshold: 12`, `periodSeconds: 5`)
  - `readinessProbe`: `GET /health/ready` (`periodSeconds: 10`, `failureThreshold: 3`) — verifies PostgreSQL `SELECT 1` and Redis `PING`.
  - `livenessProbe`: `GET /health/live` (`periodSeconds: 15`, `failureThreshold: 3`)
- **Behavior Verified:** Deliberately deploying `backend.image.tag=nonexistent-fail` kept existing ready Revision 2 pods serving traffic while Revision 3 timed out (`context deadline exceeded`), enabling clean rollback.
