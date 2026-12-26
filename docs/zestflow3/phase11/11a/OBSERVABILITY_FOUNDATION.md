# Observability Foundation

Implemented in `backend/security/observability.py` and `backend/main.py`:
- **Correlation IDs:** `X-Correlation-ID` generated/propagated on every HTTP response.
- **Sensitive Field Redaction:** `redact_sensitive_dict` redacts `password`, `token`, `access_token`, `refresh_token`, `authorization`, `x-admin-key`, `secret`.
- **Health Probes:** `GET /health/live` (process liveness) and `GET /health/ready` (verifies live PostgreSQL `SELECT 1`).
- **Prometheus Exposition (`GET /metrics`):** Protected by RBAC (`ReadOnlyAnalyst`, `FleetOperator`, `EngineeringAdmin`); exports `zestflow_uptime_seconds`, `zestflow_websocket_connections`, `zestflow_db_ready`, `zestflow_http_requests_total`, `zestflow_rate_limit_rejections_total`, `zestflow_solver_invocations_total`, `zestflow_ml_inference_count`, `zestflow_ml_inference_latency_ms_sum`.
- Full Prometheus/Grafana/OpenTelemetry stack is scheduled for Phase 11D.
