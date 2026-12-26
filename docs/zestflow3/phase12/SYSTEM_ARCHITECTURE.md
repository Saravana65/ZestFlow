# System Architecture — ZestFlow 3.0

ZestFlow 3.0 follows a modular, multi-replica service architecture. Full Mermaid diagrams for all 12 architectural views are documented in [ARCHITECTURE_DIAGRAMS.md](ARCHITECTURE_DIAGRAMS.md).

## Layer Breakdown
1. **Ingress & Edge:** Traefik Ingress (`infrastructure/helm/zestflow3/templates/ingress.yaml`) load-balances `/des`, `/auth`, `/ml`, `/routing`, `/allocation`, `/batching`, `/quality`, `/ws`, `/metrics`, and `/health` across backend replicas while serving the Vite/React SPA from `nginx-unprivileged:1.29-alpine`.
2. **Application Tier:** Stateless FastAPI (`backend/main.py`) replicas running as non-root `UID 10001`, executing async HTTP handlers, WebSocket `ConnectionManager`, and bounded CPU solver/ML workers.
3. **Authoritative Persistence:** PostgreSQL 16.4 + PostGIS 3.4.3 (`asyncpg` + `SQLAlchemy` + `GeoAlchemy2`) managing 10 Alembic revisions, spatial GiST indexes, auth/RBAC records, simulation runs/events, and shared cross-table assignment locks.
4. **Distributed Coordination:** Redis 7.4.2 (`services/redis_client.py`) providing sliding-window rate limiting, ETA/route caching, cross-replica simulation control leases, and Pub/Sub WebSocket event fan-out with `_event_id` deduplication.
5. **Observability Tier:** Prometheus (`v2.55.1`) scraping per-pod `/metrics` via headless DNS discovery + `X-Scrape-Token`, Grafana (`11.3.0`) with 8 declarative dashboards, and Jaeger (`1.62.0`) receiving OTLP HTTP spans (`:4318`) correlated with structured JSON logs.
