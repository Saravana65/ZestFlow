# Controlled Fault-Injection Experiments

Executed against the live `k3d` cluster (`zestflow3` namespace) via `backend/scripts/phase11d_benchmark.py` (`artifacts/phase11d/phase11d_summary.json`).

| ID | Experiment | Measured Outcome | Recovery | Status |
| :--- | :--- | :--- | :--- | :--- |
| `EXP-01` | Metrics Auth & Scrape Token | Unauth `401`, `X-Scrape-Token` `200` | Immediate | PASSED |
| `EXP-02` | Auth Burst Rate Limit | `15` HTTP `429` out of `35` rapid `/auth/login` requests | Windowed | PASSED |
| `EXP-03` | Backend Pod Termination | Deleted `zestflow3-backend-84cf5c84c4-jzmjn`; `6/6` `/des/health` probes returned `200` | `11.06s` | PASSED |
| `EXP-04` | Redis Pod Restart | Deleted `zestflow3-redis-676456cb9f-7gjsj`; API stayed `200`, `redis_connected: true` after restart | `10.03s` | PASSED |
| `EXP-05` | Slow WebSocket Client Isolation | `5/5` healthy clients received full 3/3 events alongside stalled client | Immediate | PASSED |
| `EXP-06` | PostgreSQL Readiness Check | `/health/ready` returned `200` with `database_backend: "postgresql"` | N/A | PASSED |
| `EXP-07` | OTel Trace Export to Jaeger | `5` traces queried from Jaeger for `zestflow-backend` | `<3s` | PASSED |
| `EXP-08` | Prometheus & Grafana Provisioning | `3/3` targets `up`, `6` alert rules loaded, `8` Grafana dashboards loaded | N/A | PASSED |
