# ZestFlow 3.0 — Architecture Diagrams

## 1. Original Hackathon Architecture (22 December 2026)
```mermaid
flowchart LR
  Customer["Customer Web / Expo Mobile"] -->|"REST + WS"| FastAPI["Single-Process FastAPI"]
  Dashboard["Co-Developer Dashboard"] -->|"WS /ws/simulation"| FastAPI
  FastAPI -->|"aiosqlite"| SQLite["SQLite (cache, reviews, schedules)"]
  FastAPI -->|"Fallback / Live"| Ext["OSRM / Nominatim / Open-Meteo / Gemini"]
```

## 2. ZestFlow 3.0 System Architecture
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

## 3. End-to-End Order Lifecycle
```mermaid
flowchart LR
  Login["1. Auth Login"] --> Cat["2. Restaurant & Menu"]
  Cat --> Create["3. Order Created"]
  Create --> ML["4. ML Prep & ETA"]
  ML --> Alloc["5. Hungarian / VRP Dispatch"]
  Alloc --> Route["6. A* / ALT / Yen Routing"]
  Route --> Fresh["7. Freshness Check"]
  Fresh --> Track["8. WS Live Tracking"]
  Track --> Done["9. Delivered & Persisted"]
```

## 4. Database ER Diagram (PostgreSQL + PostGIS)
```mermaid
erDiagram
  AUTH_USERS ||--o{ AUTH_REFRESH_TOKENS : owns
  DES_SIMULATION_RUNS ||--o{ DES_SIMULATION_EVENTS : emits
  ROAD_NODES ||--o{ ROAD_EDGES : connects
  ALLOCATION_RUNS ||--o{ RIDER_ASSIGNMENTS : produces
  BATCH_RUNS ||--o{ DELIVERY_BATCHES : groups
  QUALITY_ASSESSMENTS ||--o{ DELIVERY_BATCHES : constrains
  ML_MODEL_VERSIONS ||--o{ ML_PREDICTION_LOGS : logs
```

## 5. PostgreSQL and Redis Interaction
```mermaid
sequenceDiagram
  participant Client
  participant PodA as FastAPI Replica A
  participant Redis as Redis 7.4.2
  participant PG as PostgreSQL 16.4
  Client->>PodA: POST /des/start (idempotency_key)
  PodA->>Redis: Check rate limit & acquire lease
  Redis-->>PodA: Allowed + lease acquired
  PodA->>PG: INSERT des_simulation_runs (authoritative)
  PodA->>Redis: PUBLISH zf:dev:events:ws
```

## 6. Rider Allocation Workflow
```mermaid
flowchart TD
  Orders["Pending Orders"] --> Matrix["Build Cost Matrix (Distance, ETA, Workload, Freshness)"]
  Riders["Available Riders"] --> Matrix
  Matrix --> Solver{"Solver"}
  Solver -->|"Production"| SciPy["scipy.optimize.linear_sum_assignment"]
  Solver -->|"Educational"| PurePy["Pure-Python Hungarian O(n^3)"]
  SciPy --> Lock["Shared Transactional Rider/Order Lock"]
  PurePy --> Lock
```

## 7. Order Clustering and Batching Workflow
```mermaid
flowchart LR
  Orders["Eligible Ready Orders"] --> DBSCAN["Haversine DBSCAN Clustering"]
  DBSCAN --> VRP["Google OR-Tools CVRPTW-PDP"]
  VRP -->|"Time Window + Capacity + Freshness"| Batches["Feasible Multi-Stop Batches"]
```

## 8. Routing Algorithm Architecture
```mermaid
flowchart TD
  Req["RouteComputeRequest"] --> Graph["Directed Weighted RoadGraph"]
  Graph --> Algo{"Algorithm"}
  Algo -->|"Exact"| Dijkstra["Dijkstra / Bidirectional Dijkstra"]
  Algo -->|"Heuristic"| AStar["A* / Bidirectional A*"]
  Algo -->|"Landmark"| ALT["ALT (A* + Landmarks + Triangle Inequality)"]
  Algo -->|"Alternatives"| Yen["Yen's K-Shortest Paths"]
```

## 9. ML Training and Inference Pipeline
```mermaid
flowchart LR
  Synth["Synthetic Logistics Dataset (10k + 2k OOD)"] --> Train["Random Forest & XGBoost Training"]
  Train --> Artifact["Versioned Artifacts + SHA-256 Checksum"]
  Artifact --> Load["Single-Flight Loader (ml_inference.py)"]
  Load --> Batch["Vectorized Batch & Single Inference + Conformal Intervals"]
  Load -->|"Missing/Corrupt Artifact"| Fallback["Explicit Rule-Based Fallback"]
```

## 10. Kubernetes Deployment Architecture
```mermaid
flowchart TB
  LB["k3d LoadBalancer :8080"] --> Ing["Traefik Ingress"]
  Ing --> FE["Frontend Nginx Deployment (101)"]
  Ing --> BE["Backend Deployment (2 Replicas, 10001)"]
  BE --> PG["Postgres StatefulSet + PVC"]
  BE --> RD["Redis Deployment"]
  Prom["Prometheus"] --> BE
  Graf["Grafana"] --> Prom
  BE --> Jaeg["Jaeger OTLP"]
```

## 11. Distributed WebSocket Architecture
```mermaid
flowchart LR
  Loop["Simulation / DES Engine"] --> MgrA["ConnectionManager (Pod A)"]
  MgrA -->|"Local WS"| ClientsA["WS Clients on Pod A"]
  MgrA -->|"PUBLISH envelope + _origin_replica"| PubSub["Redis Pub/Sub"]
  PubSub -->|"Deliver"| MgrB["ConnectionManager (Pod B)"]
  MgrB -->|"Dedup _event_id + Local WS"| ClientsB["WS Clients on Pod B"]
```

## 12. Prometheus, Grafana and OpenTelemetry Architecture
```mermaid
flowchart LR
  App["FastAPI + OTel Middleware"] -->|"/metrics (X-Scrape-Token)"| Prom["Prometheus v2.55.1"]
  Prom -->|"6 Alert Rules"| Alerts["SLO Alert Evaluator"]
  Prom -->|"PromQL"| Graf["Grafana (8 Dashboards)"]
  App -->|"OTLP HTTP :4318"| Jaeg["Jaeger 1.62.0"]
  App -->|"JSON Logs + trace_id + Redaction"| Stdout["Container Logs"]
```
