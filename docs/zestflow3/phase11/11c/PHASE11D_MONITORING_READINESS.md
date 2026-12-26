# Phase 11D Monitoring Readiness

Phase 11C establishes the Kubernetes & Helm foundation for Phase 11D (Prometheus, Grafana, and OpenTelemetry):
- `GET /metrics` already exposes Prometheus text metrics (`zestflow_http_requests_total`, `zestflow_websocket_connections`, `zestflow_db_ready`, `zestflow_rate_limit_rejections_total`, `zestflow_solver_invocations_total`, `zestflow_ml_inference_*`).
- `infrastructure/helm/zestflow3/` can cleanly accept `ServiceMonitor`, Prometheus, Grafana, and OpenTelemetry Collector templates in Phase 11D upon explicit user approval.
- Recommended Phase 11D hygiene: upgrade `frontend/Dockerfile.zestflow3` base `nginx-unprivileged` tag to a currently supported Alpine release and pass `VITE_API_BASE_URL` for `SimulationContext`.
