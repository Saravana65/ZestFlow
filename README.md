# ZestFlow 3.0 — AI-Powered Logistics Optimization & Fleet Command Platform

ZestFlow began on **22 December 2026** as a hackathon prototype simulating campus food delivery with a student ordering experience and an engineering dashboard. **ZestFlow 3.0** (`engineering/zestflow-3`) upgrades that foundation through a structured **12-phase engineering roadmap** into a distributed, Kubernetes-orchestrated logistics optimization platform.

> **Scope & Honesty Note:** All machine learning models (`Random Forest`, `XGBoost`) and discrete-event simulation benchmarks are trained and evaluated on deterministic synthetic Hyderabad-bounded data rather than live production GPS/traffic feeds. Original hackathon deployments on Vercel and Render remain preserved and unmodified.

---

## Before-vs-After Comparison (Hackathon -> ZestFlow 3.0)

| Capability | Original Hackathon (22 Dec 2026) | ZestFlow 3.0 (`engineering/zestflow-3`) |
| :--- | :--- | :--- |
| **Database** | SQLite (`aiosqlite`) | **PostgreSQL 16.4 + PostGIS 3.4.3** (`asyncpg`, `GeoAlchemy2`, 10 Alembic revisions, GiST spatial index) + SQLite compatibility |
| **Distributed State** | In-process dictionaries | **Redis 7.4.2** (sliding-window rate limiting, caching, Pub/Sub WebSocket fan-out, cross-replica simulation leases) |
| **Graph Routing** | Basic A*, Dijkstra, GBFS | Directed `RoadGraph` + **Dijkstra, A*, Bidirectional Dijkstra/A*, ALT landmarks, Yen's K-shortest paths** |
| **Rider Allocation** | Greedy nearest-rider | **Global Hungarian** (`scipy.optimize.linear_sum_assignment` & pure-Python $O(n^3)$) + shared transactional locks |
| **Order Batching** | Heuristic Campus Pooling | **Haversine DBSCAN clustering** + debounced **Google OR-Tools CVRPTW-PDP** + **2-Opt TSP** |
| **Food Quality** | Static threshold checks | **11 thermal & freshness decay profiles** integrated into batching & simulation |
| **ETA & Delay Risk** | Rule-based heuristics | **Random Forest & XGBoost** (`3.016m` synthetic MAE) + conformal intervals + SHA-256 verification + rule fallback |
| **Simulation** | Single-loop live demo | **Discrete-Event Logistics Simulator** (10 scenarios, 7+ dispatch strategies, pause/resume/cancel/replay) |
| **Frontend** | Customer app + original dashboard | Preserved customer app & original dashboard + **`/command-centre` Fleet Command Centre** |
| **Security** | Unauthenticated demo routes | Persistent PostgreSQL **scrypt + JWT RBAC** (`0009`/`0010`), rate limiting, `X-Scrape-Token` |
| **Deployment & Ops** | Single process | **Docker**, **Docker Compose**, **Kubernetes (`k3d`)**, **Helm**, **Prometheus**, **8 Grafana dashboards**, **Jaeger OTLP**, **Trivy** |

---

## System Architecture

```mermaid
flowchart TB
  Client["Customer App & Fleet Command Centre"] -->|"HTTP / WS"| Ingress["Traefik Ingress"]
  Ingress -->|"Round-Robin"| API1["FastAPI Replica 1"]
  Ingress -->|"Round-Robin"| API2["FastAPI Replica 2"]
  API1 -->|"asyncpg + GeoAlchemy2"| PG["PostgreSQL 16.4 + PostGIS 3.4.3"]
  API2 -->|"asyncpg + GeoAlchemy2"| PG
  API1 <-->|"Cache / Rate Limit / PubSub / Locks"| Redis["Redis 7.4.2"]
  API2 <-->|"Cache / Rate Limit / PubSub / Locks"| Redis
  Prom["Prometheus v2.55.1"] -->|"Scrape /metrics"| API1
  Prom -->|"Scrape /metrics"| API2
  Grafana["Grafana 11.3.0"] -->|"PromQL"| Prom
  API1 -->|"OTLP HTTP :4318"| Jaeger["Jaeger 1.62.0"]
  API2 -->|"OTLP HTTP :4318"| Jaeger
```

12 detailed Mermaid architecture diagrams are available in [ARCHITECTURE_DIAGRAMS.md](docs/zestflow3/phase12/ARCHITECTURE_DIAGRAMS.md).

---

## Verified Benchmarks (Synthetic Workloads)

| Subsystem | Scale / Workload | Measured Result |
| :--- | :--- | :--- |
| **PostGIS Spatial Query** | `100,000` synthetic points | **89.29x** speedup with GiST index |
| **Graph Routing** | Up to `50,000` nodes | Benchmarked Dijkstra, A*, Bidir A*, ALT, Yen |
| **Hungarian Allocation** | Up to `250 x 250` matrix | `scipy.optimize.linear_sum_assignment` vs pure-Python $O(n^3)$ |
| **ML Batch Inference** | `1,000` predictions | **175.02 ms** vectorized (`3.016m` synthetic XGBoost MAE) |
| **DES Fleet Scaling** | `10,000` synthetic orders | `BASELINE_B_NEAREST`: `38,622` events in `6.27s` |
| **API Throughput** | `c=50` concurrent clients | **421.3 RPS** |
| **WebSocket Fan-Out** | `50` live Ingress clients | **250/250** events (`1.0` ratio, `0` duplicates, `0` console errors) |
| **K8s Pod Failover** | Live `k3d` termination | **11.06s** backend recovery (`6/6` HTTP `200`); **10.03s** Redis restart |
| **Observability Overhead** | `300` samples | **+0.0288 ms/req** median overhead |

---

## Fleet Command Centre & Observability Screenshots

- **Fleet Command Centre (`1920x1080`):** [p11d_command_centre_1920.png](artifacts/phase11d/p11d_command_centre_1920.png)
- **Grafana (`01 Fleet API Overview`):** [p11d_grafana_overview.png](artifacts/phase11d/p11d_grafana_overview.png)
- **Jaeger OpenTelemetry Traces:** [p11d_jaeger_traces.png](artifacts/phase11d/p11d_jaeger_traces.png)

---

## Quick Start

### 1. Local Development & Docker Compose
```bash
docker compose -f docker-compose.zestflow3.yml up -d
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
DATABASE_BACKEND=postgresql alembic upgrade head
uvicorn main:app --host 127.0.0.1 --port 8000
```
```bash
cd frontend
npm ci
npm run dev
```

### 2. Kubernetes (`k3d`) & Helm (`infrastructure/helm/zestflow3/`)
See the full step-by-step instructions in [DEPLOYMENT_GUIDE.md](docs/zestflow3/phase12/DEPLOYMENT_GUIDE.md).

### 3. One-Command Demo Launcher & Testing
- **Demo Launcher:** `./scripts/demo_launcher.sh` (Linux/macOS) or `.\scripts\demo_launcher.ps1` (Windows PowerShell); stop with `--stop` / `-Stop`.
- **Backend:** `cd backend && .venv/bin/pytest -q --cov=core --cov=database --cov=security` (`247 passed, 16 skipped`)
- **Frontend:** `cd frontend && npm run test -- --run && npx tsc --noEmit && npm run build` (`88 passed` across `15` files)
- **Mobile:** `cd frontend-mobile && npx tsc --noEmit && npm test -- --watchAll=false` (`248 passed` across `46` suites)

---

## Documentation, Portfolio & Credits
- **Phase 12 Documentation Suite:** [docs/zestflow3/phase12/](docs/zestflow3/phase12/FINAL_COMPLETION_REPORT.md)
- **Roadmap:** [ENGINEERING_ROADMAP.md](docs/zestflow3/ENGINEERING_ROADMAP.md)
- **CV & Interview Prep:** [CV_PROJECT_DESCRIPTION.md](docs/zestflow3/phase12/CV_PROJECT_DESCRIPTION.md) · [TECHNICAL_INTERVIEW_GUIDE.md](docs/zestflow3/phase12/TECHNICAL_INTERVIEW_GUIDE.md)
- **Demonstrations (Local MP4 Artifacts):** `ZestFlow_3_Before_vs_After_Final.mp4` (`6m 09s`, 1080p) and `ZestFlow_3_Portfolio_Showcase_Final.mp4` (`70.1s`, 1080p) stored locally in `video_deliverables/final_out/`.
- **Original Hackathon Previews (Preserved):** [Connected customer](https://frontend-mobile-ten.vercel.app/) · [Static Demo](https://zestflow-campus-web-18d.vercel.app/) · [Original engineering site](https://zestflow-frontend-lovat.vercel.app/)
- **Credits:** Original hackathon prototype built collaboratively with co-developers (22 Dec 2026); Phases 1–12 (`engineering/zestflow-3`) independently engineered, benchmarked, containerized, and documented by Saravana.
