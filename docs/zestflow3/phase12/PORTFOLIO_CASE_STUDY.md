# ZestFlow 3.0 — Portfolio Case Study

## 1. Context & Problem Statement
Food delivery platforms must jointly balance delivery latency, rider travel distance, food freshness, and fleet utilization. The original ZestFlow hackathon submission (22 December 2026) demonstrated core customer ordering, Campus Food Pooling, Reverse KOT timely ordering, and Live-Pulse reviews on a single-process FastAPI + SQLite prototype.

## 2. Engineering Transformation (Phases 1–12)
- **Reliability & Persistence (Phases 1–2):** Audited documentation against code, eliminated async lifecycle warnings, and migrated to PostgreSQL 16.4 + PostGIS 3.4.3 with Alembic migrations and GiST spatial indexes (`89.29x` spatial query speedup at 100k synthetic points).
- **Routing, Allocation & VRP (Phases 3–6):** Separated graph topology from solvers (Dijkstra, A*, Bidirectional A*, ALT, Yen's K-shortest paths), added global Hungarian assignment (`scipy.optimize.linear_sum_assignment` + educational solver), Haversine DBSCAN + OR-Tools CVRPTW-PDP batching, and 11 food thermal/freshness decay profiles.
- **ML & Discrete-Event Simulation (Phases 7–9):** Trained Random Forest & XGBoost models on 10,000 synthetic + 2,000 OOD records (`3.016m` XGBoost MAE), optimized batch inference (`175.02 ms` / 1,000 predictions), and built a pause/resume/replay discrete-event simulator with a React Fleet Command Centre.
- **Distributed Systems, K8s & Observability (Phases 10–11):** Benchmarked up to 10,000 simulated orders and `421.3 RPS` API load, added persistent PostgreSQL JWT RBAC, Redis 7.4.2 rate limiting/Pub/Sub/lifecycle coordination, Kubernetes/Helm orchestration, Prometheus (`6` alert rules), Grafana (`8` dashboards), Jaeger OTLP tracing, and Trivy container hardening.

## 3. Key Tradeoffs & Honest Limitations
- **Synthetic vs. Real-World Data:** ML models and DES workloads are trained/evaluated on synthetic Hyderabad-bounded data; real-world predictive accuracy is not claimed.
- **OR-Tools Debouncing:** Invoking OR-Tools on every tick degraded `weekday_lunch` performance in early Phase 9 tests; debouncing batch windows and introducing adaptive dispatch resolved the regression.
- **Ingress Routing:** Customer SPA routes (`/restaurants`) share path names with backend JSON endpoints; `ingress.yaml` intentionally routes `/des`, `/auth`, `/metrics`, `/health`, `/ws` to backend while preserving SPA routing.
