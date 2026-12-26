# CV & LinkedIn Project Descriptions — ZestFlow 3.0

## One-Line Project Description
Built **ZestFlow 3.0**, a distributed, Kubernetes-orchestrated food-delivery logistics optimization platform featuring PostGIS spatial indexing, Hungarian/OR-Tools dispatch, XGBoost ETA prediction, discrete-event simulation, and Prometheus/Grafana/OpenTelemetry observability.

## Three Concise CV Bullets
- Engineered a multi-replica **FastAPI + PostgreSQL 16.4/PostGIS 3.4.3 + Redis 7.4.2** logistics backend with Alembic migrations, transactional cross-table assignment locking, and scrypt/JWT RBAC (`245` passing backend tests).
- Implemented and benchmarked **A*, ALT, Yen's K-shortest paths, SciPy/Hungarian global rider allocation, Haversine DBSCAN clustering, Google OR-Tools CVRPTW-PDP batching, and XGBoost ETA/conformal interval models** (`3.016m` synthetic MAE; `175.02 ms` for `1,000` vectorized predictions).
- Containerized and deployed the stack on **Kubernetes (`k3d`) via Helm** with **Prometheus, 8 Grafana dashboards, Jaeger OpenTelemetry tracing, and Trivy-hardened non-root images**, achieving `100%` sustained WebSocket delivery across `50` concurrent clients and `11.06s` zero-downtime pod failover.

## Five Detailed CV Bullets
1. **Database & Geospatial Architecture:** Migrated persistence from SQLite to **PostgreSQL 16.4 + PostGIS 3.4.3** (`10` Alembic revisions, GiST spatial indexes), achieving an **89.29x** spatial query speedup at `100,000` synthetic records while preserving backward-compatible dual-backend repositories.
2. **Graph Routing & Combinatorial Optimization:** Built a weighted directed road-network engine supporting **Dijkstra, A*, Bidirectional A*, ALT, and Yen's K-shortest paths** (`50,000`-node benchmarks), plus **Hungarian global rider assignment** (`250x250`), **Haversine DBSCAN clustering**, and **Google OR-Tools CVRPTW-PDP** batching with food-freshness constraints.
3. **Predictive ML & Discrete-Event Simulation:** Trained and versioned **Random Forest and XGBoost** ETA, prep-time, and delay-risk models on `10,000` synthetic + `2,000` OOD records with SHA-256 artifact verification, vectorized batch inference (`1,000` rows in `175.02 ms`), and an **8-strategy discrete-event simulator** (`10,000`-order scaling) surfaced in a React **Fleet Command Centre**.
4. **Distributed Systems & High Availability:** Added **Redis 7.4.2** distributed sliding-window rate limiting, Pub/Sub WebSocket fan-out with event deduplication, and PostgreSQL-backed cross-replica simulation pause/resume/cancel lifecycle (`421.3 RPS` API throughput at `c=50`).
5. **Kubernetes, Security & Observability:** Authored a reusable **Helm chart** deployed on `k3d` with **Prometheus** (`6` alert rules), **Grafana** (`8` dashboards), **Jaeger OTLP tracing** (`+0.0288 ms` median overhead), and **Trivy** image hardening (`78 -> 0` HIGH/CRITICAL CVEs on frontend; `0` fixable on backend), validated via `8` controlled fault-injection experiments.

## LinkedIn Project Description
**ZestFlow 3.0 — Distributed Food-Delivery Logistics Optimization Platform**  
Following an initial hackathon prototype built with teammates on 22 December 2026, I independently evolved ZestFlow into **ZestFlow 3.0** through a structured 12-phase engineering roadmap (`engineering/zestflow-3`):
- Migrated storage to **PostgreSQL 16.4 + PostGIS 3.4.3** with Alembic migrations and GiST spatial indexing.
- Built **graph routing** (A*, ALT, Bidirectional A*, Yen's K-shortest paths), **Hungarian global rider allocation**, **DBSCAN + OR-Tools VRP batching**, **quality-aware freshness scoring**, and **XGBoost ETA/delay-risk prediction** with explicit rule-based fallbacks.
- Added a **discrete-event logistics simulator** and **Fleet Command Centre** comparing 7 dispatch strategies across paired synthetic seeds.
- Hardened into a multi-replica **FastAPI + Redis 7.4.2 + Kubernetes/Helm** platform instrumented with **Prometheus, Grafana, and OpenTelemetry/Jaeger**, verified by automated CI, Trivy scans, and controlled fault-injection experiments.
