# Grafana Dashboards Guide

All 8 dashboards are declaratively provisioned via `infrastructure/helm/zestflow3/templates/grafana-dashboards.yaml` into folder `ZestFlow 3.0` with datasource UID `zestflow-prometheus`.

| # | UID | Title | Primary Metrics |
| :--- | :--- | :--- | :--- |
| 1 | `zf-api-overview` | 01 Fleet API Overview | `zestflow_http_requests_total`, `zestflow_http_request_duration_ms_bucket`, `up` |
| 2 | `zf-routing-solvers` | 02 Routing & Graph Solvers | `zestflow_solver_calls_total`, `zestflow_solver_duration_ms_sum` |
| 3 | `zf-alloc-batch` | 03 Rider Allocation & Batching | `/allocation.*`, `/batching.*`, `zestflow_solver_calls_total` |
| 4 | `zf-ml-eta` | 04 ML ETA & Inference | `zestflow_ml_predictions_total` |
| 5 | `zf-des-sim` | 05 DES Simulation Lifecycle | `zestflow_active_des_runs`, `zestflow_des_runs_total` |
| 6 | `zf-pg-redis` | 06 PostgreSQL & Redis Health | `zestflow_database_healthy`, `zestflow_redis_connected`, `zestflow_db_query_errors_total` |
| 7 | `zf-ws-realtime` | 07 WebSocket & Real-Time Delivery | `zestflow_ws_connections_active`, `zestflow_ws_messages_sent_total`, `_dropped_total` |
| 8 | `zf-sec-ratelimit` | 08 Security, Auth & Rate Limiting | `zestflow_rate_limit_hits_total`, `zestflow_auth_events_total` |

Verified via Grafana `/api/search?type=dash-db` (`8` dashboards loaded) and rendered screenshot `artifacts/phase11d/p11d_grafana_overview.png`.
