# OpenTelemetry Tracing Architecture

## Implementation
- `backend/requirements.txt`: `opentelemetry-api`, `opentelemetry-sdk`, `opentelemetry-instrumentation-fastapi`, `opentelemetry-exporter-otlp-proto-http`.
- `backend/config.py`: `otel_enabled`, `otel_exporter_endpoint`, `otel_sample_ratio`.
- `backend/security/observability.py`: `configure_otel()`, `get_tracer()`, `start_span()`, `otel_status_dict()`.
- `backend/main.py`: Initializes `configure_otel` in `lifespan`, instruments FastAPI routes, and creates HTTP route spans with `http.method`, `http.route`, and `correlation_id`.
- `infrastructure/helm/zestflow3/templates/observability.yaml`: Deploys `jaegertracing/all-in-one:1.62.0` (`COLLECTOR_OTLP_ENABLED=true`, port `4318` OTLP HTTP, `16686` UI).

## Live Verification
- Jaeger `/api/services` returned `["zestflow-backend"]`.
- Jaeger `/api/traces?service=zestflow-backend&limit=5` returned `5` traces (and UI showed `100 Traces` total across `/metrics`, `/ws/simulation`, `/health/ready`).
- Screenshot: `artifacts/phase11d/p11d_jaeger_traces.png`.
