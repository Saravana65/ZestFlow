# Prometheus Alerting Rules & SLOs

Configured in `infrastructure/helm/zestflow3/templates/observability.yaml` (`alerts.yml`, group `zestflow3-slo-alerts`).

| Alert Name | Expression | `for` | Severity | Live Cluster State |
| :--- | :--- | :--- | :--- | :--- |
| `ZestFlowBackendDown` | `up{job="zestflow-backend"} == 0` | `20s` | `critical` | Loaded (`inactive`) |
| `ZestFlowHigh5xxRate` | `5xx / total > 0.05` (1m rate) | `30s` | `critical` | Loaded (`inactive`) |
| `ZestFlowHighP95Latency` | `histogram_quantile(0.95, ...) > 500` | `1m` | `warning` | Loaded (`inactive`) |
| `ZestFlowDatabaseUnhealthy` | `zestflow_database_healthy == 0` | `20s` | `critical` | Loaded (`inactive`) |
| `ZestFlowRedisDisconnected` | `zestflow_redis_connected == 0` | `30s` | `warning` | Loaded (`inactive`) |
| `ZestFlowWebSocketDrops` | `increase(zestflow_ws_messages_dropped_total[2m]) > 5` | `30s` | `warning` | Loaded (`inactive`) |

Verified via `GET /api/v1/rules` against live `zestflow3-prometheus` (`6` rules loaded).
