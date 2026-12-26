# Algorithm Reference — ZestFlow 3.0

| Algorithm | Module | Time Complexity | Space | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| Dijkstra / Bidir Dijkstra | `core/graph_search.py`, `core/advanced_routing.py` | $O((V+E)\log V)$ | $O(V)$ | Exact shortest path |
| A* / Bidirectional A* | `core/graph_search.py`, `core/advanced_routing.py` | $O((V+E)\log V)$ | $O(V)$ | Goal-directed routing |
| ALT (Landmarks) | `core/advanced_routing.py` | $O(k(V+E)\log V)$ prep | $O(kV)$ | Tighter triangle-inequality heuristic |
| Yen's K-Shortest | `core/advanced_routing.py` | $O(KV(E+V\log V))$ | $O(KV)$ | Alternative route generation |
| Hungarian (`linear_sum_assignment` & Pure Python) | `core/allocation.py` | $O(n^3)$ | $O(n^2)$ | Global 1-to-1 rider-order matching |
| Haversine DBSCAN | `core/dbscan.py` | $O(N^2)$ | $O(N)$ | Geographic order clustering |
| OR-Tools CVRPTW-PDP | `core/batching_vrp.py` | Heuristic + Local Search | $O(N^2)$ | Constrained multi-stop pickup-delivery |
| 2-Opt TSP | `core/route_optimizer.py` | $O(m^2)$ / pass | $O(m)$ | Intra-batch stop refinement |
| Freshness Decay | `core/freshness_engine.py` | $O(1)$ / item | $O(1)$ | Exponential quality & thermal scoring |
