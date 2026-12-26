# Technical Interview Guide — ZestFlow 3.0

## 1. Two-Minute Interview Pitch
"ZestFlow started as a 22 December 2026 hackathon prototype for campus food pooling and timely ordering on FastAPI and SQLite. Afterward, I upgraded it across 12 engineering phases into ZestFlow 3.0: a distributed logistics optimization platform on PostgreSQL/PostGIS, Redis, and Kubernetes. On the algorithmic side, I built a directed road-graph engine with A*, ALT, and Yen's K-shortest paths, global Hungarian rider allocation, Haversine DBSCAN clustering, and OR-Tools CVRPTW-PDP batching with food-freshness constraints. I also trained XGBoost ETA and delay-risk models on synthetic data with SHA-256 artifact checks and built a discrete-event simulator to benchmark dispatch strategies across paired random seeds. Finally, I containerized the backend and React Command Centre, deployed them via Helm on `k3d` with Prometheus, 8 Grafana dashboards, and Jaeger OpenTelemetry tracing, and validated resilience with 8 fault-injection experiments."

## 2. Five-Minute Deep Dive
- **Persistence:** Explain `DATABASE_BACKEND=postgresql` (`asyncpg`, `GeoAlchemy2`, `0001`–`0010` Alembic migrations) vs SQLite test mode, and how shared transactional locks prevent a rider or order from being double-assigned across individual allocation and multi-order batching tables.
- **Optimization:** Explain why greedy nearest-rider fails globally and how Hungarian `O(n^3)` / `linear_sum_assignment` solves bipartite matching, then why multi-order batching requires DBSCAN spatial pre-clustering + OR-Tools CVRPTW-PDP.
- **Simulation & ML:** Explain why `quoted_sla_mins` leakage had to be guarded, why vectorized DataFrame inference cut 1,000-row latency from `30.6s` to `175.02 ms`, and why DES strategies are compared with paired seeds and explicit `delivered / eligible` denominators.
- **Distributed Systems & Ops:** Explain Redis Pub/Sub `_origin_replica` + `_event_id` deduplication for cross-pod WebSockets, `X-Scrape-Token` on `/metrics`, and `k3d` fault-injection recovery (`11.06s` pod failover, `10.03s` Redis restart).

## 3. Algorithm Time & Space Complexities
- **Dijkstra / A*:** $O((V + E)\log V)$ time with binary heap, $O(V)$ space.
- **ALT (A* + Landmarks):** $O(k(V + E)\log V)$ preprocessing for $k$ landmarks; $O(V)$ landmark table; tighter admissible lower bound via triangle inequality $|d(u, L) - d(v, L)|$.
- **Yen's K-Shortest Paths:** $O(K \cdot V \cdot (E + V \log V))$ worst-case time.
- **Hungarian Algorithm:** $O(n^3)$ time, $O(n^2)$ space for $n \times n$ cost matrix.
- **DBSCAN (Haversine):** $O(N^2)$ pairwise distance without spatial index; $O(N \log N)$ with spatial index.
- **2-Opt TSP:** $O(m^2)$ per improvement pass on $m$ stops.

## 4. Frequently Asked Questions
- **Q: Why PostgreSQL + PostGIS instead of MongoDB?**  
  A: Rider/order assignment and batching require ACID cross-table transactions (`SELECT ... FOR UPDATE` / unique lock tables) plus GiST spatial indexing (`89.29x` speedup at 100k records).
- **Q: Why did you keep an explicit rule-based fallback alongside XGBoost?**  
  A: If model artifacts fail SHA-256 verification or are missing in a constrained environment, the service degrades deterministically without crashing dispatch.
- **Q: How do you prevent WebSocket slow clients from blocking other users?**  
  A: `ConnectionManager` uses per-socket `asyncio.Lock` and `asyncio.wait_for(..., timeout=0.5s)`, evicting stalled sockets while healthy clients continue at full speed.
- **Q: What are the project's known weaknesses?**  
  A: ML/DES benchmarks use synthetic data rather than live production GPS/traffic feeds; `zestflow3-backend:p11d` still reports 53 unfixed upstream Debian 13.8 CVEs; and `ingress.yaml` scopes backend routing to `/des`, `/auth`, `/metrics`, `/health`, `/ws` rather than customer SPA routes.
