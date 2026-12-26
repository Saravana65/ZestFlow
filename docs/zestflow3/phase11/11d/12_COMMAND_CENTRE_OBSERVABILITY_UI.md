# Fleet Command Centre Observability UI Integration

Updated `frontend/src/features/command-centre/CommandCentrePage.tsx` (`ML & System Health` tab, `Distributed System Observability` card) to display live fields from `GET /des/health`:
- Replica ID & uptime (`zestflow3-backend-84cf5c84c4-lprbh`)
- API & PostgreSQL connectivity (`ok / connected`)
- Redis & Distributed Rate Limiter status (`Connected • Distributed`)
- Redis cache hits / misses / PubSub counters
- Active ML model & version (`xgboost (zestflow_ml_v1_s42)`)
- WebSocket clients & active simulation jobs
- API P95 latency & 5xx error rate (`56.2 ms • 0.00%` observed in `p11d_command_centre_1920.png`)
- OpenTelemetry tracing status (`OTLP Active`) and external Grafana link
