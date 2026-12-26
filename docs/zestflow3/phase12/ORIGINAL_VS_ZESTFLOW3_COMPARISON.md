# Original Hackathon Version vs. ZestFlow 3.0

| Dimension | Original Hackathon (22 Dec 2026) | ZestFlow 3.0 (`engineering/zestflow-3`) |
| :--- | :--- | :--- |
| **Database** | SQLite (`aiosqlite`) | PostgreSQL 16.4 + PostGIS 3.4.3 (`asyncpg`, `GeoAlchemy2`, 10 Alembic revisions) + SQLite compatibility |
| **Caching & Coordination** | In-process Python dicts | Redis 7.4.2 (rate limiting, caching, Pub/Sub WS fan-out, simulation leases) |
| **Graph Routing** | Basic A* / Dijkstra / GBFS | Directed RoadGraph + Dijkstra, A*, Bidirectional Dijkstra/A*, ALT landmarks, Yen's K-shortest |
| **Rider Allocation** | Greedy nearest-rider | Global Hungarian (`scipy.optimize.linear_sum_assignment` + pure-Python `O(n^3)`) + shared transactional locks |
| **Batching & VRP** | Heuristic campus pooling | Haversine DBSCAN clustering + debounced Google OR-Tools CVRPTW-PDP + 2-Opt TSP |
| **Food Freshness** | Static threshold checks | 11 thermal/quality decay profiles integrated into batching & DES |
| **ETA & Delay Prediction** | Rule-based heuristics | Random Forest & XGBoost (`3.016m` synthetic MAE) + conformal intervals + SHA-256 verification + rule fallback |
| **Simulation** | Single-loop live demo | Reproducible Discrete-Event Simulator (10 scenarios, 7+ strategies, pause/resume/replay) |
| **Frontend Dashboards** | Customer app + original dashboard | Preserved customer app & original dashboard + `/command-centre` Fleet Command Centre |
| **Security & Auth** | Unauthenticated demo routes | Persistent PostgreSQL scrypt + JWT RBAC (`AuthService`), rate limiting, `X-Scrape-Token` |
| **Deployment & Monitoring** | Single process | Dockerfiles, Docker Compose, Kubernetes (`k3d`), Helm chart, Prometheus, Grafana (8 dashboards), Jaeger OTLP, Trivy |
