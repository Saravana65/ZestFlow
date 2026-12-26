# Prometheus Metrics Catalog

Implemented in `backend/security/observability.py` (`MetricsRegistry`) and exposed at `GET /metrics` in `backend/main.py`.

## Authentication
- Supports either:
  1. `X-Scrape-Token` header matching `PROMETHEUS_SCRAPE_TOKEN` (used by cluster-internal Prometheus).
  2. Bearer JWT for `READ_ONLY_ANALYST`, `FLEET_OPERATOR`, or `ENGINEERING_ADMIN`.
- Unauthenticated requests return `401 Unauthorized`.

## Exported Metrics
- `zestflow_http_requests_total{method,path,status}` (counter, route-template normalized)
- `zestflow_http_request_duration_ms_bucket{method,path,le}` / `_sum` / `_count` (histogram: 5..5000 ms + `+Inf`)
- `zestflow_rate_limit_hits_total{scope}` (counter)
- `zestflow_auth_events_total{action,outcome}` (counter)
- `zestflow_solver_calls_total{solver,status}` & `zestflow_solver_duration_ms_{sum,count}`
- `zestflow_ml_predictions_total{model}` (counter)
- `zestflow_des_runs_total{status}` & `zestflow_des_events_emitted_total`
- `zestflow_ws_connections_active`, `zestflow_ws_messages_sent_total`, `zestflow_ws_messages_dropped_total`
- `zestflow_db_queries_total{backend}`, `zestflow_db_query_errors_total`, `zestflow_database_healthy{backend}`
- `zestflow_redis_ops_total{op,outcome}`, `zestflow_redis_connected`
- `zestflow_otel_enabled`, `zestflow_active_des_runs`, `zestflow_process_uptime_seconds`
