# ZestFlow — Architecture Overview (Phase 3)

## End-to-End Routing & Simulation Flow

```text
Client / React-Leaflet (:5173)
   │
   ├── POST /orders/create or /chaos/spawn-pool-order
   │      │
   │      ▼
   │   AutonomousGroundingAgent (backend/agents/grounding.py)
   │      ├── NominatimGeocoder + Campus Gate Registry (core/geography.py)
   │      ├── OSRMRoutingProvider (/route & /table) + SQLiteCacheManager
   │      └── Simulation dish estimates (core/heuristics.py: classify_simulation_dish_defaults)
   │      │
   │      ▼
   │   AlgorithmDispatcher (backend/core/dispatcher.py)
   │      ├── active_orders < 4  ──▶ a_star(graph, f = g + h)
   │      └── active_orders >= 4 ──▶ greedy_best_first_search(graph, f = h)
   │                                  └─▶ A_STAR fallback if freshness deadline violated
   │      │
   │      ▼
   │   SimulationEngine (backend/sim/state_machine.py)
   │      ├── DirectedWeightedGraph (road_network_graph or corridor logistics_stop_graph)
   │      ├── Traffic injection -> reroute if alternative road exists (+1 route_version),
   │      │                        else retain route & recalculate ETA honestly
   │      ├── g_cost (elapsed travel mins) & h_cost (admissible remaining heuristic mins)
   │      └── Broadcasts snapshot to WS /ws/simulation (1000ms loop)
   │
   └── WS /ws/simulation ◀── Snapshot JSON (contracts/simulation.schema.json)
```

## Graph Types
- **Logistics Stop Graph (`GraphBuilder.build_logistics_stop_graph`):** Directed graph across pickup hubs, campus gates, rider starts, and active stops weighted by OSRM Table API durations and distances. Unreachable matrix entries (`null`) are omitted. A single OSRM route corridor sets `street_rerouting_supported=False`.
- **Road-Network Graph (`GraphBuilder.build_road_network_from_osm_json`):** Directed street-intersection graph built from permitted OpenStreetMap JSON extracts preserving `oneway` rules and alternative corridors (`street_rerouting_supported=True`).
