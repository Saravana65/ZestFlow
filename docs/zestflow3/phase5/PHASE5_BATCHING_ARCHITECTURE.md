# ZestFlow 3.0 — Phase 5 Batching, DBSCAN & OR-Tools VRP Architecture

## Existing Pooling Preserved

- `backend/core/clustering.py` and `backend/core/pooling.py` (`PoolingEngine`) remain intact for simulation compatibility.

## Phase 5 Subsystems

1. **Geographic DBSCAN (`backend/core/dbscan.py`):** Deterministic Haversine-metric DBSCAN (`pickup`, `delivery`, `corridor` modes), explicit noise order IDs (`cluster_id = -1`), and candidate-only labeling.
2. **Batch Feasibility & Baselines (`backend/core/batching_vrp.py`):**
   - Hard validator (`validate_route_feasibility`): vehicle capacity, `max_orders_per_batch`, pickup-before-delivery precedence, prep ready times, delivery deadlines, max route duration, and max detour factor.
   - Educational TSP Nearest-Neighbor + 2-opt (`solve_tsp_nearest_neighbor_2opt`), explicitly distinguished from constrained PDP.
   - Baselines (`INDEPENDENT`, `GREEDY_BATCHING`) and Google OR-Tools `pywrapcp.RoutingModel` (`OR_TOOLS_VRP`, `HYBRID_DBSCAN_VRP`) solving open-ended Capacitated Pickup-and-Delivery with Time Windows (`AddPickupAndDelivery`, `SameVehicle`, `AddDimensionWithVehicleCapacity`, `AddDisjunction`, `GUIDED_LOCAL_SEARCH`).
   - Dynamic replanning (`replan_batches`): preserves `PICKED_UP` orders on their assigned rider without automatic transfer.
3. **PostgreSQL Concurrency (`0004_phase5_batching_vrp` + `database/batching_repository.py`):**
   - Partial unique indexes `uq_active_delivery_batch_rider` (one active multi-order route per rider) and `uq_active_delivery_batch_order` (one active batch per order).
4. **Non-Blocking API & WebSocket (`main.py` + `models/batching.py`):**
   - `POST /batching/cluster-preview`, `POST /batching/preview`, `POST /batching/execute` (offloaded via `asyncio.to_thread`, broadcasts `batch_optimized` post-commit), and `GET /batching/history`.
