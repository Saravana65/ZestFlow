# Helm Observability Deployment

## Chart Additions (`infrastructure/helm/zestflow3/`)
- `templates/backend.yaml`: Added headless Service `{{ .Release.Name }}-backend-headless` (`clusterIP: None`) for per-pod DNS service discovery by Prometheus.
- `templates/configmap.yaml`: Added `OTEL_ENABLED`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_SAMPLE_RATIO`, `PROMETHEUS_SCRAPE_TOKEN`, `GRAFANA_URL`.
- `templates/observability.yaml`: Conditional (`observability.enabled`) deployment of:
  - `prom/prometheus:v2.55.1` (`9090`, 128Mi/384Mi)
  - `jaegertracing/all-in-one:1.62.0` (`16686` UI, `4318` OTLP HTTP, 128Mi/384Mi)
  - `grafana/grafana:11.3.0` (`3000`, 128Mi/320Mi)
- `templates/grafana-dashboards.yaml`: Provisioned datasource + 8 JSON dashboards.
- `values-codespaces.yaml`: Enables `observability.enabled: true` and `observability.otel.enabled: true` for Codespaces validation.
