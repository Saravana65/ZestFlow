# Phase 11D Acceptance Checklist

| Requirement | Status | Evidence |
| :--- | :--- | :--- |
| Fix GitHub Actions `redis_enabled` failure | DONE | `backend/tests/test_phase9_command_centre.py:74`, `test_phase11d_observability.py` |
| Fix global WebSocket/API URL config (0 console errors) | DONE | `frontend/src/services/env.ts`, `artifacts/phase11d/console_errors.json` |
| Sustained WS verification (10, 25, 50 clients) | DONE | `50/50` clients, `250/250` events (`1.0` ratio) |
| Trivy container security remediation & rescan | DONE | Frontend `78 -> 0`; Backend `0` fixable, `0` Python CVEs |
| Prometheus metrics + 6 alert rules + headless scraping | DONE | `GET /metrics`, `3/3` targets `up`, `6` rules loaded |
| 8 declarative Grafana JSON dashboards | DONE | `grafana-dashboards.yaml`, `p11d_grafana_overview.png` |
| OpenTelemetry OTLP tracing + Jaeger verification | DONE | `5`+ traces (`100` in UI), `p11d_jaeger_traces.png` |
| Structured JSON logging + credential redaction | DONE | `StructuredJsonFormatter`, `test_structured_json_formatter_redacts_secrets` |
| Command Centre observability card integration | DONE | `CommandCentrePage.tsx`, `p11d_command_centre_1920.png` |
| 8 controlled fault-injection experiments | DONE | `EXP-01`..`EXP-08` all `passed: true` |
| Observability overhead benchmark | DONE | `+0.0288 ms/req` median (300 samples) |
| Protected branches & ₹0 spend preserved | DONE | Unchanged protected SHAs, ₹0 additional cost |
