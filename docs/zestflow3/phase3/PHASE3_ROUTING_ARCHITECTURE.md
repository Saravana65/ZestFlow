# ZestFlow 3.0 — Phase 3 Routing Architecture & Audit

## Existing Baseline Audited & Preserved

- `backend/core/graph.py`: `DirectedWeightedGraph`, `GraphNode`, `GraphEdge` (non-negative distance/duration, `traffic_multiplier >= 1.0`, `available` flag, `adj` and `reverse_adj`).
- `backend/core/heuristics.py`: `compute_graph_upper_bound_speed_kmh` + `admissible_time_heuristic_mins` (Haversine km / upper-bound speed * 60).
- `backend/core/graph_search.py`: `dijkstra`, `a_star`, `greedy_best_first_search` (preserved unchanged for existing simulation/API compatibility).

## Phase 3 Extensions Added

- `backend/core/road_network.py`: `RoadNetworkGraph`, `RoadEdgeMeta` (`road_category`, `one_way`, `speed_limit_kmh`), `snap_coordinate`, `bounding_box`, `connected_components_count`, `build_hyderabad_campus_road_network()`, `generate_synthetic_road_graph()`.
- `backend/core/advanced_routing.py`: `RoutingObjective`, `TimeDependentProfile` (FIFO-validated), `bidirectional_dijkstra`, `bidirectional_astar` (Ikeda/Goldberg consistent average potential), `yens_k_shortest_paths`, and `ALTIndex` / `alt_astar`.
- `backend/database/road_network_repository.py` + `backend/migrations/versions/0002_phase3_road_network.py`: bulk PostgreSQL/PostGIS persistence + GiST node snapping (`ST_Distance` / `<->`).
- `backend/main.py` + `backend/models/routing.py`: additive `GET /routing/graph/info` and `POST /routing/compute` endpoints.
